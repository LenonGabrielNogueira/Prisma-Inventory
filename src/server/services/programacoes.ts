import { Prisma, type TipoProgramacao } from "@prisma/client";
import { AppError, NaoEncontrado } from "@/lib/erros";
import { proximaOcorrencia } from "@/lib/recorrencia";
import { lerDataProgramacao } from "@/lib/recorrencia";
import { validarInventario } from "@/lib/validacao/inventario";
import { programacaoSchema } from "@/lib/validacao/programacao";
import { prisma } from "@/server/db";
import { exigirPapel } from "@/server/permissoes";
import type { ContextoUnidade } from "@/types";
import { validarUnidade } from "./unidades";
import { filtroUnidade } from "./localizacoes";
import { travarUnidadeInventario } from "./inventarios";

function filtroProgramacao(c: ContextoUnidade) {
  return { ...filtroUnidade(c), deletadoEm: null };
}

export async function listarProgramacoes(
  c: ContextoUnidade,
  tipo?: TipoProgramacao,
  limite?: number,
) {
  await validarUnidade(c, c.unidadeId);
  return prisma.programacao.findMany({
    where: { ...filtroProgramacao(c), tipo },
    orderBy: [
      { ativa: "desc" },
      { proximaExecucao: "asc" },
      { nome: "asc" },
      { id: "asc" },
    ],
    take: limite,
    include: {
      categoria: { select: { nome: true } },
      secao: { select: { nome: true } },
    },
  });
}

export async function obterProgramacao(c: ContextoUnidade, id: string) {
  await validarUnidade(c, c.unidadeId);
  const p = await prisma.programacao.findFirst({
    where: { ...filtroProgramacao(c), id },
    include: {
      categoria: { select: { nome: true } },
      secao: { select: { nome: true } },
      itens: {
        where: { empresaId: c.empresaId },
        include: {
          item: { select: { id: true, nome: true, codigoInterno: true } },
        },
        orderBy: { item: { nome: "asc" } },
      },
      execucoes: {
        where: { empresaId: c.empresaId },
        orderBy: { executadaEm: "desc" },
        include: { inventario: { select: { id: true, codigo: true } } },
      },
    },
  });
  if (!p) throw new NaoEncontrado("Programação não encontrada nesta unidade.");
  return p;
}

export async function travarProgramacao(
  tx: Prisma.TransactionClient,
  id: string,
  c?: ContextoUnidade,
) {
  // A leitura após adquirir o lock vê as alterações da execução ou edição anterior.
  const linhas = await tx.$queryRaw<{ id: string }[]>(
    c
      ? Prisma.sql`SELECT id FROM "Programacao" WHERE id = ${id}
          AND "empresaId" = ${c.empresaId} AND "unidadeId" = ${c.unidadeId} AND "deletadoEm" IS NULL FOR UPDATE`
      : Prisma.sql`SELECT id FROM "Programacao" WHERE id = ${id} AND "deletadoEm" IS NULL FOR UPDATE`,
  );
  if (!linhas.length) {
    if (c) throw new NaoEncontrado("Programação não encontrada nesta unidade.");
    return null;
  }
  return tx.programacao.findUniqueOrThrow({ where: { id } });
}

async function validarDados(
  tx: Prisma.TransactionClient,
  c: ContextoUnidade,
  entrada: unknown,
  agora: Date,
) {
  const recebido = entrada as Record<string, unknown>;
  const dataLocal = typeof recebido.proximaExecucao === "string"
    ? lerDataProgramacao(recebido.proximaExecucao, c.fusoHorario ?? "America/Sao_Paulo")
    : recebido.proximaExecucao;
  const { itemIds, ...d } = validarInventario(programacaoSchema, { ...recebido, proximaExecucao: dataLocal });
  if (d.proximaExecucao <= agora)
    throw new AppError("A próxima execução deve estar no futuro.");
  if (
    d.categoriaId &&
    !(await tx.categoria.findFirst({
      where: { id: d.categoriaId, empresaId: c.empresaId, deletadoEm: null },
      select: { id: true },
    }))
  )
    throw new NaoEncontrado("Categoria não encontrada nesta empresa.");
  if (
    d.secaoId &&
    !(await tx.secao.findFirst({
      where: { id: d.secaoId, ...filtroUnidade(c), deletadoEm: null },
      select: { id: true },
    }))
  )
    throw new NaoEncontrado("Seção não encontrada nesta unidade.");
  const ids = d.usarAltoValor ? [] : [...new Set(itemIds)];
  if (
    ids.length &&
    (await tx.item.count({
      where: {
        id: { in: ids },
        empresaId: c.empresaId,
        ativo: true,
        deletadoEm: null,
        ...itensDaUnidade(c),
      },
    })) !== ids.length
  )
    throw new NaoEncontrado(
      "Há itens que não estão disponíveis nesta unidade.",
    );
  return {
    ...d,
    descricao: d.descricao || null,
    categoriaId: d.categoriaId ?? null,
    secaoId: d.secaoId ?? null,
    itens: ids.map((itemId) => ({ itemId, empresaId: c.empresaId })),
  };
}

export async function criarProgramacao(
  c: ContextoUnidade,
  entrada: unknown,
  agora = new Date(),
) {
  exigirPapel(c);
  return prisma.$transaction(async (tx) => {
    await travarUnidadeInventario(tx, c);
    const autor = await tx.usuario.findFirst({
      where: { id: c.usuarioId, empresaId: c.empresaId, removidoEm: null },
    });
    if (!autor)
      throw new NaoEncontrado("Usuário não encontrado nesta empresa.");
    const { itens, ...d } = await validarDados(tx, c, entrada, agora);
    return tx.programacao.create({
      data: {
        ...filtroUnidade(c),
        ...d,
        inicioEm: d.proximaExecucao,
        criadoPorId: c.usuarioId,
        itens: { createMany: { data: itens } },
      },
    });
  });
}

export async function atualizarProgramacao(
  c: ContextoUnidade,
  id: string,
  entrada: unknown,
  agora = new Date(),
) {
  exigirPapel(c);
  return prisma.$transaction(async (tx) => {
    const p = (await travarProgramacao(tx, id, c))!;
    await travarUnidadeInventario(tx, c);
    const { itens, tipo, escopo, ...d } = await validarDados(
      tx,
      c,
      entrada,
      agora,
    );
    if (tipo !== p.tipo || escopo !== p.escopo)
      throw new AppError("O tipo e o escopo da programação são fixos.");
    const preservarInicio =
      p.recorrencia === d.recorrencia &&
      +d.proximaExecucao === +(p.proximaExecucao ?? p.inicioEm ?? 0);
    await tx.programacaoItem.deleteMany({
      where: { programacaoId: id, empresaId: c.empresaId },
    });
    return tx.programacao.update({
      where: { id },
      data: {
        ...d,
        inicioEm: preservarInicio ? p.inicioEm : d.proximaExecucao,
        itens: { createMany: { data: itens } },
      },
    });
  });
}

export async function alterarSituacaoProgramacao(
  c: ContextoUnidade,
  id: string,
  acao: "pausar" | "ativar" | "deletar",
  agora = new Date(),
) {
  exigirPapel(c);
  return prisma.$transaction(async (tx) => {
    const p = (await travarProgramacao(tx, id, c))!;
    await travarUnidadeInventario(tx, c);
    if (acao === "deletar")
      return tx.programacao.update({
        where: { id },
        data: { ativa: false, deletadoEm: agora },
      });
    if (acao === "pausar")
      return tx.programacao.update({ where: { id }, data: { ativa: false } });
    if (p.ativa) return p;
    const base = p.proximaExecucao ?? p.inicioEm ?? agora;
    const proximaExecucao =
      p.recorrencia === "UNICA" && !p.proximaExecucao
        ? null
        : base > agora
          ? base
          : proximaOcorrencia(base, p.recorrencia, agora, p.inicioEm ?? base, c.fusoHorario ?? "America/Sao_Paulo");
    if (!proximaExecucao)
      throw new AppError(
        "Edite a programação e informe uma nova data futura antes de ativá-la.",
      );
    return tx.programacao.update({
      where: { id },
      data: { ativa: true, proximaExecucao },
    });
  });
}

function itensDaUnidade(
  c: Pick<ContextoUnidade, "empresaId" | "unidadeId">,
): Prisma.ItemWhereInput {
  return {
    OR: [
      { saldos: { some: filtroUnidade(c) } },
      { posicoes: { some: filtroUnidade(c) } },
    ],
  };
}

export async function listarItensAltoValor(
  c: Pick<ContextoUnidade, "empresaId" | "unidadeId">,
  tx: Prisma.TransactionClient = prisma,
) {
  return tx.item.findMany({
    where: {
      empresaId: c.empresaId,
      ativo: true,
      deletadoEm: null,
      altoValor: true,
      ...itensDaUnidade(c),
    },
    select: { id: true, nome: true, codigoInterno: true },
    orderBy: { nome: "asc" },
  });
}

export async function listarItensProgramacao(
  c: ContextoUnidade,
  daUnidade = true,
) {
  exigirPapel(c);
  await validarUnidade(c, c.unidadeId);
  return prisma.item.findMany({
    where: {
      empresaId: c.empresaId,
      ativo: true,
      deletadoEm: null,
      ...(daUnidade ? { ...itensDaUnidade(c) } : {}),
    },
    select: { id: true, nome: true, codigoInterno: true },
    orderBy: { nome: "asc" },
  });
}
