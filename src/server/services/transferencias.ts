import { Prisma } from "@prisma/client";
import { z } from "zod";
import { AppError, ConflitoDeDados, NaoEncontrado } from "@/lib/erros";
import { validarQuantidade } from "@/lib/quantidade";
import { diferencaPendente } from "@/lib/transferencia-regras";
import {
  cancelarTransferenciaSchema,
  enviarTransferenciaSchema,
  filtrosTransferenciaSchema,
  receberTransferenciaSchema,
  resolverTransferenciaSchema,
} from "@/lib/validacao/transferencia";
import { prisma } from "@/server/db";
import { exigirPapel } from "@/server/permissoes";
import type { Contexto, ContextoUnidade } from "@/types";
import { registrarMovimentacao } from "./movimentacoes";

type Tx = Prisma.TransactionClient;
const opcoesTransacao = { maxWait: 60000, timeout: 60000 };
const unidades = {
  unidadeOrigem: { select: { id: true, nome: true } },
  unidadeDestino: { select: { id: true, nome: true } },
} satisfies Prisma.TransferenciaInclude;
const ordemItens = [
  { itemId: "asc" },
  { posicaoOrigemId: { sort: "asc", nulls: "first" } },
] satisfies Prisma.TransferenciaItemOrderByWithRelationInput[];

async function validarAutor(tx: Tx, c: Contexto) {
  const usuario = await tx.usuario.findFirst({
    where: { id: c.usuarioId, empresaId: c.empresaId, removidoEm: null },
    select: { id: true },
  });
  if (!usuario)
    throw new NaoEncontrado("Usuário não encontrado nesta empresa.");
}
const incluirItens = {
  item: { select: { nome: true, codigoInterno: true, unidadeMedida: true } },
  posicaoOrigem: { select: { codigo: true } },
  posicaoDestino: { select: { codigo: true } },
} satisfies Prisma.TransferenciaItemInclude;

function validar<S extends z.ZodType>(
  schema: S,
  entrada: unknown,
): z.output<S> {
  const r = schema.safeParse(entrada);
  if (!r.success)
    throw new AppError(r.error.issues[0]?.message ?? "Transferência inválida.");
  return r.data;
}

async function travarUnidades(
  tx: Tx,
  empresaId: string,
  ids: [string, string],
) {
  const ativas = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Unidade" WHERE "empresaId" = ${empresaId}
      AND id IN (${Prisma.join(ids)}) AND ativa ORDER BY id FOR SHARE`;
  if (ativas.length !== 2)
    throw new NaoEncontrado("Unidade ativa não encontrada nesta empresa.");
}

const comparar = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
function ordenarPorPosicao<L extends { itemId: string }>(
  linhas: L[],
  posicao: (linha: L) => string | null,
) {
  return linhas.sort(
    (a, b) =>
      comparar(a.itemId, b.itemId) ||
      comparar(posicao(a) ?? "", posicao(b) ?? ""),
  );
}

export async function enviarTransferencia(
  c: ContextoUnidade,
  entrada: unknown,
) {
  exigirPapel(c, ["ADMIN", "GERENTE", "ESTOQUISTA"]);
  const d = validar(enviarTransferenciaSchema, entrada);
  if (d.unidadeOrigemId && d.unidadeOrigemId !== c.unidadeId)
    throw new AppError(
      "Troque para a unidade de origem para enviar a transferência.",
    );
  if (d.unidadeDestinoId === c.unidadeId)
    throw new AppError("A unidade de destino deve ser diferente da origem.");
  return prisma.$transaction(async (tx) => {
    const { empresaId } = c;
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${JSON.stringify([empresaId, "transferencia", d.chaveIdempotencia])}, 0))`;
    const existente = await tx.transferencia.findFirst({
      where: { empresaId, chaveIdempotencia: d.chaveIdempotencia },
    });
    if (existente) {
      if (existente.unidadeOrigemId !== c.unidadeId)
        throw new NaoEncontrado("Transferência não encontrada nesta unidade.");
      return existente;
    }
    await travarUnidades(tx, empresaId, [c.unidadeId, d.unidadeDestinoId]);
    const { proxTransferencia } = await tx.empresa.update({
      where: { id: empresaId },
      data: { proxTransferencia: { increment: 1 } },
      select: { proxTransferencia: true },
    });
    const ids = [...new Set(d.itens.map((linha) => linha.itemId))];
    const itens = await tx.$queryRaw<{ id: string; unidadeMedida: string }[]>`
      SELECT id, "unidadeMedida" FROM "Item" WHERE "empresaId" = ${empresaId}
        AND "deletadoEm" IS NULL AND id IN (${Prisma.join(ids)}) ORDER BY id FOR SHARE`;
    if (itens.length !== ids.length)
      throw new NaoEncontrado("Item não encontrado nesta empresa.");
    const medidas = new Map(itens.map((item) => [item.id, item.unidadeMedida]));
    const agrupadas = new Map<
      string,
      {
        itemId: string;
        posicaoOrigemId: string | null;
        quantidadeEnviada: Prisma.Decimal;
      }
    >();
    for (const linha of d.itens) {
      const { itemId } = linha;
      const posicaoOrigemId = linha.posicaoOrigemId ?? null;
      const chave = JSON.stringify([itemId, posicaoOrigemId]);
      const quantidade = validarQuantidade(
        linha.quantidade,
        medidas.get(itemId)!,
      );
      const soma = quantidade.plus(
        agrupadas.get(chave)?.quantidadeEnviada ?? 0,
      );
      agrupadas.set(chave, {
        itemId,
        posicaoOrigemId,
        quantidadeEnviada: validarQuantidade(soma, medidas.get(itemId)!),
      });
    }
    const linhas = ordenarPorPosicao(
      [...agrupadas.values()],
      (linha) => linha.posicaoOrigemId,
    );
    const transferencia = await tx.transferencia.create({
      data: {
        empresaId,
        unidadeOrigemId: c.unidadeId,
        unidadeDestinoId: d.unidadeDestinoId,
        codigo: "TRF-" + String(proxTransferencia - 1).padStart(4, "0"),
        criadoPorId: c.usuarioId,
        chaveIdempotencia: d.chaveIdempotencia,
        observacao: d.observacao || null,
        referencia: d.referencia || null,
        itens: {
          createMany: {
            data: linhas.map((linha) => ({ ...linha, empresaId })),
          },
        },
      },
    });
    for (const [indice, linha] of linhas.entries()) {
      await registrarMovimentacao(
        c,
        {
          tipo: "SAIDA_TRANSFERENCIA",
          itemId: linha.itemId,
          posicaoOrigemId: linha.posicaoOrigemId,
          quantidade: linha.quantidadeEnviada.toFixed(),
          chaveIdempotencia: `transferencia:${d.chaveIdempotencia}:${indice}`,
        },
        { tx, transferenciaId: transferencia.id },
      );
    }
    return transferencia;
  }, opcoesTransacao);
}

async function travarTransferencia(
  tx: Tx,
  c: ContextoUnidade,
  id: string,
  lado: "destino" | "envolvida",
) {
  const empresaId = c.empresaId;
  const resumo = await tx.transferencia.findFirst({
    where: { id, empresaId },
    select: { unidadeOrigemId: true, unidadeDestinoId: true, ...unidades },
  });
  if (!resumo) throw new NaoEncontrado("Transferência não encontrada.");
  const { unidadeOrigemId, unidadeDestinoId } = resumo;
  const envolvida =
    c.unidadeId === unidadeOrigemId || c.unidadeId === unidadeDestinoId;
  if ((lado === "destino" && c.unidadeId !== unidadeDestinoId) || !envolvida)
    throw new AppError(`Troque para a unidade ${resumo.unidadeDestino.nome}.`);
  await travarUnidades(tx, empresaId, [unidadeOrigemId, unidadeDestinoId]);
  await validarAutor(tx, c);
  await tx.$queryRaw`SELECT id FROM "Transferencia" WHERE id = ${id} AND "empresaId" = ${empresaId} FOR UPDATE`;
  return tx.transferencia.findFirstOrThrow({
    where: { id, empresaId },
    include: {
      itens: {
        where: { empresaId },
        include: incluirItens,
        orderBy: ordemItens,
      },
    },
  });
}
type TransferenciaTravada = Awaited<ReturnType<typeof travarTransferencia>>;
type Linha = TransferenciaTravada["itens"][number];

async function registrarEntrada(
  tx: Tx,
  c: ContextoUnidade,
  t: TransferenciaTravada,
  linha: Linha,
  quantidade: Prisma.Decimal,
  posicaoDestinoId: string | null,
  evento: "receber" | "cancelar" | "devolver",
) {
  if (quantidade.isZero()) return;
  await registrarMovimentacao(
    c,
    {
      tipo: "ENTRADA_TRANSFERENCIA",
      itemId: linha.itemId,
      posicaoDestinoId,
      quantidade: quantidade.toFixed(),
      chaveIdempotencia: `transferencia:${t.chaveIdempotencia}:${evento}:${linha.id}`,
    },
    { tx, transferenciaId: t.id },
  );
}

export async function receberTransferencia(
  c: ContextoUnidade,
  entrada: unknown,
) {
  exigirPapel(c, ["ADMIN", "GERENTE", "ESTOQUISTA"]);
  const d = validar(receberTransferenciaSchema, entrada);
  return prisma.$transaction(async (tx) => {
    const t = await travarTransferencia(tx, c, d.id, "destino");
    if (t.status !== "EM_TRANSITO")
      throw new ConflitoDeDados(
        "Somente transferências em trânsito podem ser recebidas.",
      );
    const recebidas = new Map(d.itens.map((linha) => [linha.id, linha]));
    if (recebidas.size !== d.itens.length || recebidas.size !== t.itens.length)
      throw new AppError(
        "Informe o recebimento de todas as linhas uma única vez.",
      );
    const linhas = t.itens.map((linha) => {
      const dados = recebidas.get(linha.id);
      if (!dados) throw new AppError("Linha inválida no recebimento.");
      const quantidade = /^0+(?:[.,]0{1,3})?$/.test(dados.quantidadeRecebida)
        ? new Prisma.Decimal(0)
        : validarQuantidade(
            dados.quantidadeRecebida,
            linha.quantidadeEnviada.isInteger()
              ? linha.item.unidadeMedida
              : undefined,
          );
      if (quantidade.gt(linha.quantidadeEnviada))
        throw new AppError(
          `A quantidade recebida de ${linha.item.nome} excede a enviada.`,
        );
      return { ...linha, quantidade, posicao: dados.posicaoDestinoId ?? null };
    });
    const ids = [
      ...new Set(linhas.flatMap(({ posicao }) => (posicao ? [posicao] : []))),
    ];
    const validas = await tx.posicao.count({
      where: {
        id: { in: ids },
        empresaId: c.empresaId,
        unidadeId: c.unidadeId,
        deletadoEm: null,
      },
    });
    if (validas !== ids.length)
      throw new NaoEncontrado("Posição não encontrada na unidade de destino.");
    for (const linha of ordenarPorPosicao(linhas, (l) => l.posicao)) {
      await registrarEntrada(
        tx,
        c,
        t,
        linha,
        linha.quantidade,
        linha.posicao,
        "receber",
      );
      await tx.transferenciaItem.update({
        where: { id: linha.id, empresaId: c.empresaId },
        data: {
          quantidadeRecebida: linha.quantidade,
          posicaoDestinoId: linha.posicao,
        },
      });
    }
    const completa = linhas.every((linha) =>
      linha.quantidade.eq(linha.quantidadeEnviada),
    );
    return tx.transferencia.update({
      where: { id: t.id, empresaId: c.empresaId },
      data: {
        status: completa ? "RECEBIDA" : "COM_DIVERGENCIA",
        recebidoPorId: c.usuarioId,
        recebidoEm: new Date(),
      },
    });
  }, opcoesTransacao);
}

async function posicoesDevolucao(tx: Tx, t: TransferenciaTravada) {
  const ids = t.itens.flatMap((linha) =>
    linha.posicaoOrigemId ? [linha.posicaoOrigemId] : [],
  );
  const ativas = await tx.posicao.findMany({
    where: {
      id: { in: ids },
      empresaId: t.empresaId,
      unidadeId: t.unidadeOrigemId,
      deletadoEm: null,
    },
    select: { id: true },
  });
  const validas = new Set(ativas.map((p) => p.id));
  return (linha: Linha) =>
    linha.posicaoOrigemId && validas.has(linha.posicaoOrigemId)
      ? linha.posicaoOrigemId
      : null;
}

export async function resolverDivergenciaTransferencia(
  c: ContextoUnidade,
  entrada: unknown,
) {
  exigirPapel(c);
  const d = validar(resolverTransferenciaSchema, entrada);
  return prisma.$transaction(async (tx) => {
    const t = await travarTransferencia(tx, c, d.id, "envolvida");
    if (t.status !== "COM_DIVERGENCIA")
      throw new ConflitoDeDados(
        "A transferência não tem divergências pendentes.",
      );
    const decisoes = new Map(d.itens.map((linha) => [linha.id, linha]));
    const pendentes = t.itens.filter((linha) => diferencaPendente(linha).gt(0));
    if (
      decisoes.size !== d.itens.length ||
      decisoes.size !== pendentes.length ||
      pendentes.some((l) => !decisoes.has(l.id))
    )
      throw new AppError(
        "Informe uma decisão para cada linha com divergência.",
      );
    const posicao = await posicoesDevolucao(tx, t);
    const origem = { ...c, unidadeId: t.unidadeOrigemId };
    for (const linha of ordenarPorPosicao(pendentes, posicao)) {
      const decisao = decisoes.get(linha.id)!;
      const quantidade = diferencaPendente(linha);
      if (decisao.tipo === "DEVOLUCAO")
        await registrarEntrada(
          tx,
          origem,
          t,
          linha,
          quantidade,
          posicao(linha),
          "devolver",
        );
      await tx.transferenciaItem.update({
        where: { id: linha.id, empresaId: c.empresaId },
        data: {
          quantidadePerdida:
            decisao.tipo === "PERDA" ? { increment: quantidade } : undefined,
          quantidadeDevolvida:
            decisao.tipo === "DEVOLUCAO"
              ? { increment: quantidade }
              : undefined,
          justificativaDivergencia: decisao.justificativa || null,
        },
      });
    }
    return tx.transferencia.update({
      where: { id: t.id, empresaId: c.empresaId },
      data: { status: "RECEBIDA" },
    });
  }, opcoesTransacao);
}

export async function cancelarTransferencia(
  c: ContextoUnidade,
  entrada: unknown,
) {
  exigirPapel(c);
  const d = validar(cancelarTransferenciaSchema, entrada);
  return prisma.$transaction(async (tx) => {
    const t = await travarTransferencia(tx, c, d.id, "envolvida");
    if (t.status !== "EM_TRANSITO")
      throw new ConflitoDeDados(
        "Somente transferências em trânsito podem ser canceladas.",
      );
    const posicao = await posicoesDevolucao(tx, t);
    const origem = { ...c, unidadeId: t.unidadeOrigemId };
    for (const linha of ordenarPorPosicao(t.itens, posicao)) {
      await registrarEntrada(
        tx,
        origem,
        t,
        linha,
        linha.quantidadeEnviada,
        posicao(linha),
        "cancelar",
      );
      await tx.transferenciaItem.update({
        where: { id: linha.id, empresaId: c.empresaId },
        data: {
          quantidadeDevolvida: linha.quantidadeEnviada,
        },
      });
    }
    return tx.transferencia.update({
      where: { id: t.id, empresaId: c.empresaId },
      data: {
        status: "CANCELADA",
        canceladoEm: new Date(),
        canceladoPorId: c.usuarioId,
        justificativaCancelamento: d.justificativa,
      },
    });
  }, opcoesTransacao);
}

export async function obterTransferencia(c: Contexto, id: string) {
  const t = await prisma.transferencia.findFirst({
    where: { id, empresaId: c.empresaId },
    include: {
      ...unidades,
      itens: {
        where: { empresaId: c.empresaId },
        include: incluirItens,
        orderBy: ordemItens,
      },
      movimentacoes: {
        where: { empresaId: c.empresaId },
        orderBy: [{ criadoEm: "asc" }, { id: "asc" }],
        select: {
          id: true,
          tipo: true,
          quantidade: true,
          unidadeId: true,
          criadoEm: true,
          item: { select: { nome: true } },
        },
      },
    },
  });
  if (!t) throw new NaoEncontrado("Transferência não encontrada.");
  return t;
}

export async function listarTransferencias(
  c: ContextoUnidade,
  filtros: z.infer<typeof filtrosTransferenciaSchema>,
  limite = 20,
) {
  const where: Prisma.TransferenciaWhereInput = {
    empresaId: c.empresaId,
    status: filtros.aba === "receber" ? "EM_TRANSITO" : filtros.status,
    ...(filtros.aba === "receber"
      ? { unidadeDestinoId: c.unidadeId }
      : filtros.aba === "enviadas"
        ? { unidadeOrigemId: c.unidadeId }
        : {
            OR: [
              { unidadeOrigemId: c.unidadeId },
              { unidadeDestinoId: c.unidadeId },
            ],
          }),
  };
  const [transferencias, total] = await prisma.$transaction([
    prisma.transferencia.findMany({
      where,
      include: { ...unidades, _count: { select: { itens: true } } },
      orderBy: [{ enviadoEm: "desc" }, { id: "desc" }],
      take: limite,
      skip: (filtros.pagina - 1) * limite,
    }),
    prisma.transferencia.count({ where }),
  ]);
  return { transferencias, total };
}
