import { Prisma } from "@prisma/client";
import { AppError, ConflitoDeDados, NaoEncontrado } from "@/lib/erros";
import { validarQuantidadeContagem } from "@/lib/inventario-regras";
import {
  contagemSchema,
  extraSchema,
  validarInventario,
} from "@/lib/validacao/inventario";
import { prisma } from "@/server/db";
import type { ContextoUnidade } from "@/types";
import { filtroUnidade } from "./localizacoes";
import {
  exigirEstadoInventario,
  exigirParesDisponiveis,
  obterInventario,
  travarInventario,
  travarParesInventario,
  travarUnidadeInventario,
  type TxInventario,
} from "./inventarios";

export const selecionarItemContagem = {
  id: true,
  nome: true,
  codigoInterno: true,
  unidadeMedida: true,
} satisfies Prisma.ItemSelect;

const selecionarLinhaCega = (empresaId: string) =>
  ({
    id: true,
    origem: true,
    status: true,
    posicaoId: true,
    posicao: { select: { id: true, codigo: true } },
    item: {
      select: {
        ...selecionarItemContagem,
        codigosBarras: {
          where: { empresaId },
          select: { codigo: true },
          orderBy: { codigo: "asc" },
        },
      },
    },
  }) satisfies Prisma.InventarioLinhaSelect;

type Inventario = Awaited<ReturnType<typeof obterInventario>>;
type Alvo = { itemId: string; posicaoId: string | null };
export type ItemContagem = Prisma.ItemGetPayload<{
  select: typeof selecionarItemContagem;
}>;

function posicoesDoEscopo(
  c: ContextoUnidade,
  inv: Inventario,
): Prisma.PosicaoWhereInput {
  const base = { ...filtroUnidade(c), deletadoEm: null };
  return {
    ...base,
    prateleira: {
      ...base,
      modulo: { ...base, secao: { ...base, id: inv.secaoId ?? undefined } },
    },
  };
}

function itensDoEscopo(
  c: ContextoUnidade,
  inv: Inventario,
): Prisma.ItemWhereInput {
  return {
    empresaId: c.empresaId,
    deletadoEm: null,
    ativo: true,
    categoriaId: inv.categoriaId ?? undefined,
  };
}

export async function carregarContagem(c: ContextoUnidade, id: string) {
  return prisma.$transaction(
    async (tx) => {
      const inventario = await travarInventario(tx, c, id, true);
      exigirEstadoInventario(inventario.status, "EM_CONTAGEM");
      const where = { inventarioId: id, empresaId: c.empresaId };
      const linhas = await tx.inventarioLinha.findMany({
        where: { ...where, status: { in: ["PENDENTE", "CONTADA"] } },
        select: {
          ...selecionarLinhaCega(c.empresaId),
          contagens: {
            where: {
              empresaId: c.empresaId,
              rodada: inventario.rodadaAtual,
              usuarioId: c.usuarioId,
            },
            select: { quantidade: true },
          },
        },
        orderBy: [
          { posicao: { codigo: "asc" } },
          { item: { nome: "asc" } },
          { id: "asc" },
        ],
      });
      return {
        inventario,
        linhas: linhas.map(({ contagens, ...l }) => ({
          ...l,
          quantidadeMinha: contagens[0]?.quantidade.toFixed() ?? null,
        })),
      };
    },
    { timeout: 15000 },
  );
}

export async function carregarPainelInventario(c: ContextoUnidade, id: string) {
  return prisma.$transaction(async (tx) => {
    const inventario = await travarInventario(tx, c, id, true);
    const grupos = await tx.inventarioLinha.groupBy({
      by: ["status"],
      where: { inventarioId: id, empresaId: c.empresaId },
      _count: { _all: true },
    });
    const total = grupos.reduce((n, g) => n + g._count._all, 0);
    const pendentes =
      grupos.find((g) => g.status === "PENDENTE")?._count._all ?? 0;
    return { inventario, total, processadas: total - pendentes };
  });
}

export async function buscarItensContagem(
  c: ContextoUnidade,
  id: string,
  termo: string,
  exato = false,
) {
  const inv = await obterInventario(c, id);
  exigirEstadoInventario(inv.status, "EM_CONTAGEM");
  const q = termo.trim().slice(0, 100);
  if (!q) return [];
  const escopo = itensDoEscopo(c, inv);
  const barras = {
    codigosBarras: { some: { empresaId: c.empresaId, codigo: q } },
  };
  if (exato) {
    const porBarras = await prisma.item.findFirst({
      where: { ...escopo, ...barras },
      select: selecionarItemContagem,
    });
    if (porBarras) return [porBarras];
    const porCodigo = await prisma.item.findFirst({
      where: { ...escopo, codigoInterno: q },
      select: selecionarItemContagem,
    });
    return porCodigo ? [porCodigo] : [];
  }
  return prisma.item.findMany({
    where: {
      ...escopo,
      OR: [
        barras,
        { codigoInterno: q },
        { nome: { contains: q, mode: "insensitive" } },
      ],
    },
    select: selecionarItemContagem,
    orderBy: [{ nome: "asc" }, { id: "asc" }],
    take: 20,
  });
}

export async function listarPosicoesContagem(c: ContextoUnidade, id: string) {
  const inv = await obterInventario(c, id);
  exigirEstadoInventario(inv.status, "EM_CONTAGEM");
  return prisma.posicao.findMany({
    where: posicoesDoEscopo(c, inv),
    select: { id: true, codigo: true },
    orderBy: { codigo: "asc" },
  });
}

export async function lerPosicaoContagem(
  c: ContextoUnidade,
  id: string,
  token: string,
) {
  const inv = await obterInventario(c, id);
  exigirEstadoInventario(inv.status, "EM_CONTAGEM");
  const p = await prisma.posicao.findFirst({
    where: {
      ...posicoesDoEscopo(c, inv),
      qrCode: {
        empresaId: c.empresaId,
        token,
        tipo: "POSICAO",
        deletadoEm: null,
      },
    },
    select: { id: true },
  });
  if (!p) throw new NaoEncontrado("Leia o QR de uma posição deste inventário.");
  return p.id;
}

function exigirRodada(inv: Inventario, rodada: number) {
  exigirEstadoInventario(inv.status, "EM_CONTAGEM");
  if (inv.rodadaAtual !== rodada)
    throw new ConflitoDeDados("A rodada mudou. Atualize a contagem.");
}

async function gravar(
  tx: TxInventario,
  c: ContextoUnidade,
  linhaId: string,
  alvo: Alvo,
  unidadeMedida: string,
  rodada: number,
  texto: string,
) {
  const quantidade = validarQuantidadeContagem(texto, unidadeMedida);
  const usuario = await tx.usuario.findFirst({
    where: { id: c.usuarioId, empresaId: c.empresaId, removidoEm: null },
    select: { id: true },
  });
  if (!usuario)
    throw new NaoEncontrado("Usuário não encontrado nesta empresa.");
  const [leitura] = await tx.$queryRaw<
    { referencia: Prisma.Decimal; instante: Date }[]
  >`
    SELECT COALESCE((SELECT quantidade FROM "Saldo" WHERE "empresaId" = ${c.empresaId}
      AND "unidadeId" = ${c.unidadeId} AND "itemId" = ${alvo.itemId}
      AND "posicaoId" IS NOT DISTINCT FROM ${alvo.posicaoId}::text), 0) AS referencia,
      clock_timestamp() AS instante`;
  const dados = {
    quantidade,
    saldoSistema: leitura.referencia,
    usuarioId: c.usuarioId,
    atualizadoEm: leitura.instante,
  };
  await tx.inventarioContagem.upsert({
    where: { linhaId_rodada: { linhaId, rodada } },
    create: {
      ...dados,
      linhaId,
      rodada,
      empresaId: c.empresaId,
      criadoEm: leitura.instante,
    },
    update: dados,
    select: { id: true },
  });
  await tx.inventarioLinha.update({
    where: { id: linhaId },
    data: { status: "CONTADA" },
    select: { id: true },
  });
}

async function travarLinhaContagem(
  tx: TxInventario,
  c: ContextoUnidade,
  id: string,
  linhaId: string,
) {
  const [linha] = await tx.$queryRaw<({ id: string; status: string } & Alvo)[]>`
    SELECT id, status, "itemId", "posicaoId" FROM "InventarioLinha"
    WHERE id = ${linhaId} AND "inventarioId" = ${id} AND "empresaId" = ${c.empresaId} FOR UPDATE`;
  if (!linha) throw new NaoEncontrado("Linha não encontrada neste inventário.");
  if (linha.status !== "PENDENTE" && linha.status !== "CONTADA")
    throw new ConflitoDeDados("Esta linha já foi resolvida.");
  return linha;
}

async function validarAlvo(
  tx: TxInventario,
  c: ContextoUnidade,
  inv: Inventario,
  alvo: Alvo,
) {
  const item = await tx.item.findFirst({
    where: { ...itensDoEscopo(c, inv), id: alvo.itemId },
    select: { unidadeMedida: true },
  });
  if (!item) throw new NaoEncontrado("Item não encontrado neste escopo.");
  if (alvo.posicaoId === null) {
    if (inv.escopo === "SECAO")
      throw new NaoEncontrado("Selecione uma posição da seção.");
  } else if (
    !(await tx.posicao.findFirst({
      where: { ...posicoesDoEscopo(c, inv), id: alvo.posicaoId },
      select: { id: true },
    }))
  )
    throw new NaoEncontrado("Posição não encontrada neste escopo e unidade.");
  return item;
}

export async function registrarContagem(
  c: ContextoUnidade,
  id: string,
  linhaId: string,
  entrada: unknown,
) {
  const d = validarInventario(contagemSchema, entrada);
  await prisma.$transaction(
    async (tx) => {
      const inv = await travarInventario(tx, c, id, true);
      exigirRodada(inv, d.rodada);
      const linha = await travarLinhaContagem(tx, c, id, linhaId);
      const item = await validarAlvo(tx, c, inv, linha);
      await gravar(
        tx,
        c,
        linha.id,
        linha,
        item.unidadeMedida,
        d.rodada,
        d.quantidade,
      );
    },
    { timeout: 30000, maxWait: 15000 },
  );
  return "Contagem registrada.";
}

export async function registrarItemEncontrado(
  c: ContextoUnidade,
  id: string,
  entrada: unknown,
) {
  const d = validarInventario(extraSchema, entrada);
  await prisma.$transaction(
    async (tx) => {
      await travarUnidadeInventario(tx, c);
      await travarParesInventario(tx, c);
      const inv = await travarInventario(tx, c, id, true);
      exigirRodada(inv, d.rodada);
      const alvo = { itemId: d.itemId, posicaoId: d.posicaoId };
      const item = await validarAlvo(tx, c, inv, alvo);
      const where = { empresaId: c.empresaId, inventarioId: id };
      const existente = await tx.inventarioLinha.findFirst({
        where: { ...where, ...alvo },
        select: { id: true },
      });
      if (existente) {
        const linha = await travarLinhaContagem(tx, c, id, existente.id);
        await gravar(
          tx,
          c,
          linha.id,
          alvo,
          item.unidadeMedida,
          d.rodada,
          d.quantidade,
        );
        return;
      }
      await exigirParesDisponiveis(tx, c, [alvo], id);
      if ((await tx.inventarioLinha.count({ where })) >= 5000)
        throw new AppError("O inventário atingiu o limite de 5.000 linhas.");
      const linha = await tx.inventarioLinha.create({
        data: { ...where, ...alvo, origem: "ENCONTRADA" },
        select: { id: true },
      });
      await gravar(
        tx,
        c,
        linha.id,
        alvo,
        item.unidadeMedida,
        d.rodada,
        d.quantidade,
      );
    },
    { timeout: 30000, maxWait: 15000 },
  );
  return "Contagem registrada.";
}

export async function dadosFolhaContagem(c: ContextoUnidade, id: string) {
  return prisma.$transaction(
    async (tx) => {
      const inventario = await travarInventario(tx, c, id, true);
      exigirEstadoInventario(inventario.status, "EM_CONTAGEM");
      const { posicao, item } = selecionarLinhaCega(c.empresaId);
      const linhas = await tx.inventarioLinha.findMany({
        where: {
          inventarioId: id,
          empresaId: c.empresaId,
          status:
            inventario.rodadaAtual > 1
              ? "PENDENTE"
              : { in: ["PENDENTE", "CONTADA"] },
        },
        select: { posicao, item },
        orderBy: [
          { posicao: { codigo: "asc" } },
          { item: { nome: "asc" } },
          { id: "asc" },
        ],
      });
      return { inventario, linhas };
    },
    { timeout: 15000 },
  );
}
