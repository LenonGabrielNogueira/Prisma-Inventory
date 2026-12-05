import { Prisma, type StatusInventario } from "@prisma/client";
import { AppError, ConflitoDeDados, NaoEncontrado } from "@/lib/erros";
import {
  criarInventarioSchema,
  justificativaObrigatoriaSchema,
  validarInventario,
  type EntradaInventario,
} from "@/lib/validacao/inventario";
import { prisma } from "@/server/db";
import { exigirPapel } from "@/server/permissoes";
import type { ContextoUnidade } from "@/types";
import { filtroUnidade } from "./localizacoes";
import { validarUnidade } from "./unidades";

export type TxInventario = Prisma.TransactionClient;
const LIMITE_LINHAS = 5000;
const abertos: StatusInventario[] = ["EM_CONTAGEM", "EM_REVISAO"];

export const selecionarInventario = {
  id: true,
  automatico: true,
  programacaoId: true,
  programacao: { select: { deletadoEm: true } },
  codigo: true,
  nome: true,
  escopo: true,
  categoriaId: true,
  secaoId: true,
  status: true,
  rodadaAtual: true,
  observacao: true,
  criadoEm: true,
  encerradoContagemEm: true,
  concluidoEm: true,
  canceladoEm: true,
  justificativaCancelamento: true,
  unidade: { select: { nome: true } },
  categoria: { select: { nome: true } },
  secao: { select: { nome: true, codigo: true } },
} satisfies Prisma.InventarioSelect;

export async function obterInventario(
  c: ContextoUnidade,
  id: string,
  tx: TxInventario = prisma,
) {
  const inventario = await tx.inventario.findFirst({
    where: {
      ...filtroUnidade(c),
      id,
      unidade: { empresaId: c.empresaId, ativa: true },
    },
    select: selecionarInventario,
  });
  if (!inventario)
    throw new NaoEncontrado("Inventário não encontrado nesta unidade.");
  return inventario;
}

export async function travarUnidadeInventario(
  tx: TxInventario,
  c: ContextoCriacao,
) {
  const unidades = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Unidade" WHERE id = ${c.unidadeId} AND "empresaId" = ${c.empresaId} AND ativa FOR SHARE`;
  if (!unidades.length)
    throw new NaoEncontrado("Selecione uma unidade ativa da sua empresa.");
}

// Criação e inclusão de pares precisam verificar a mesma unidade sob o mesmo lock.
export async function travarParesInventario(
  tx: TxInventario,
  c: ContextoCriacao,
) {
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${JSON.stringify(["inventarios", c.empresaId, c.unidadeId])}, 0))`;
}

export async function travarInventario(
  tx: TxInventario,
  c: ContextoUnidade,
  id: string,
  compartilhado = false,
) {
  await travarUnidadeInventario(tx, c);
  const linhas = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Inventario" WHERE id = ${id} AND "empresaId" = ${c.empresaId}
      AND "unidadeId" = ${c.unidadeId} ${compartilhado ? Prisma.sql`FOR SHARE` : Prisma.sql`FOR UPDATE`}`;
  if (!linhas.length)
    throw new NaoEncontrado("Inventário não encontrado nesta unidade.");
  return obterInventario(c, id, tx);
}

export function exigirEstadoInventario(
  atual: StatusInventario,
  esperado: StatusInventario,
) {
  if (atual !== esperado)
    throw new ConflitoDeDados(
      esperado === "EM_CONTAGEM"
        ? "O inventário não está em contagem."
        : "O inventário não está em revisão.",
    );
}

export class InventarioSemLinhas extends AppError {
  constructor() {
    super("O escopo selecionado não tem linhas para contagem.");
  }
}

type ContextoCriacao = Pick<
  ContextoUnidade,
  "empresaId" | "unidadeId" | "usuarioId"
>;
type EscopoCriacao = ReturnType<typeof criarInventarioSchema.parse>;
type Par = { itemId: string; posicaoId: string | null };

export async function exigirParesDisponiveis(
  tx: TxInventario,
  c: ContextoCriacao,
  pares: Par[],
  exceto = "",
) {
  const conflitos = await tx.$queryRaw<
    { codigo: string; quantidade: number }[]
  >`
    SELECT i.codigo, count(*)::int AS quantidade
    FROM "Inventario" i JOIN "InventarioLinha" l ON l."inventarioId" = i.id AND l."empresaId" = i."empresaId"
    JOIN jsonb_to_recordset(${JSON.stringify(pares)}::jsonb) AS p("itemId" text, "posicaoId" text)
      ON p."itemId" = l."itemId" AND p."posicaoId" IS NOT DISTINCT FROM l."posicaoId"
    WHERE i."empresaId" = ${c.empresaId} AND i."unidadeId" = ${c.unidadeId}
      AND i.status IN ('EM_CONTAGEM','EM_REVISAO') AND i.id <> ${exceto}
    GROUP BY i.codigo ORDER BY i.codigo`;
  if (conflitos.length) {
    const detalhes = conflitos
      .map((i) => i.codigo + " (" + i.quantidade + ")")
      .join(", ");
    const total = conflitos.reduce((n, i) => n + i.quantidade, 0);
    throw new ConflitoDeDados(
      `${total} par(es) de item e posição já estão em inventário aberto: ${detalhes}.`,
    );
  }
}

async function gerarPares(
  tx: TxInventario,
  c: ContextoCriacao,
  d: EscopoCriacao,
  automatico = false,
) {
  const base = filtroUnidade(c);
  if (
    d.escopo === "CATEGORIA" &&
    !(await tx.categoria.findFirst({
      where: { id: d.categoriaId, empresaId: c.empresaId, deletadoEm: null },
      select: { id: true },
    }))
  )
    throw new NaoEncontrado("Categoria não encontrada nesta empresa.");
  if (
    d.escopo === "SECAO" &&
    !(await tx.secao.findFirst({
      where: { ...base, id: d.secaoId, deletadoEm: null },
      select: { id: true },
    }))
  )
    throw new NaoEncontrado("Seção não encontrada nesta unidade.");

  if (
    d.escopo === "ITENS" &&
    !automatico &&
    (await tx.item.count({
      where: {
        empresaId: c.empresaId,
        id: { in: d.itemIds },
        deletadoEm: null,
      },
    })) !== d.itemIds.length
  )
    throw new NaoEncontrado(
      "Há itens que não pertencem ao catálogo da empresa.",
    );

  const pares = await tx.$queryRaw<Par[]>`
    WITH candidatos AS (
      SELECT "itemId", "posicaoId" FROM "Saldo"
        WHERE "empresaId" = ${c.empresaId} AND "unidadeId" = ${c.unidadeId} AND quantidade > 0
      UNION
      SELECT "itemId", "posicaoId" FROM "ItemPosicao"
        WHERE "empresaId" = ${c.empresaId} AND "unidadeId" = ${c.unidadeId}
    )
    SELECT p."itemId", p."posicaoId" FROM candidatos p
    JOIN "Item" i ON i.id = p."itemId" AND i."empresaId" = ${c.empresaId}
    LEFT JOIN "Posicao" pos ON pos.id = p."posicaoId"
      AND pos."empresaId" = ${c.empresaId} AND pos."unidadeId" = ${c.unidadeId} AND pos."deletadoEm" IS NULL
    LEFT JOIN "Prateleira" pr ON pr.id = pos."prateleiraId" AND pr."deletadoEm" IS NULL
    LEFT JOIN "Modulo" m ON m.id = pr."moduloId" AND m."deletadoEm" IS NULL
    LEFT JOIN "Secao" s ON s.id = m."secaoId" AND s."deletadoEm" IS NULL
    WHERE i.ativo AND i."deletadoEm" IS NULL AND (p."posicaoId" IS NULL OR s.id IS NOT NULL)
      ${d.escopo === "CATEGORIA" ? Prisma.sql`AND i."categoriaId" = ${d.categoriaId}` : Prisma.empty}
      ${d.escopo === "SECAO" ? Prisma.sql`AND s.id = ${d.secaoId}` : Prisma.empty}
      ${d.escopo === "ITENS" ? Prisma.sql`AND i.id IN (SELECT jsonb_array_elements_text(${JSON.stringify(d.itemIds)}::jsonb))` : Prisma.empty}
    LIMIT ${LIMITE_LINHAS + 1}`;
  if (pares.length > LIMITE_LINHAS)
    throw new AppError(
      "O inventário ultrapassa 5.000 linhas. Escolha um escopo menor.",
    );
  return pares;
}

export async function preverInventario(
  c: ContextoUnidade,
  entrada: EntradaInventario,
) {
  exigirPapel(c);
  const d = validarInventario(criarInventarioSchema, entrada);
  return prisma.$transaction(async (tx) => {
    await travarUnidadeInventario(tx, c);
    return (await gerarPares(tx, c, d)).length;
  });
}

export async function criarInventario(
  c: ContextoUnidade,
  entrada: EntradaInventario,
) {
  exigirPapel(c);
  const d = validarInventario(criarInventarioSchema, entrada);
  return prisma.$transaction((tx) => criarInventarioInterno(tx, c, d), {
    timeout: 30000,
    maxWait: 15000,
  });
}

// Uso exclusivo de serviços de servidor. A autorização cabe ao ponto de entrada.
export async function criarInventarioInterno(
  tx: TxInventario,
  c: ContextoCriacao,
  d: EscopoCriacao,
  programacaoId?: string,
) {
  await travarUnidadeInventario(tx, c);
  await travarParesInventario(tx, c);
  const autor = await tx.usuario.findFirst({
    where: { id: c.usuarioId, empresaId: c.empresaId, removidoEm: null },
    select: { id: true },
  });
  if (!autor) throw new NaoEncontrado("Usuário não encontrado nesta empresa.");
  const pares = await gerarPares(tx, c, d, Boolean(programacaoId));
  if (!pares.length) throw new InventarioSemLinhas();
  await exigirParesDisponiveis(tx, c, pares);
  const empresa = await tx.empresa.update({
    where: { id: c.empresaId },
    data: { proxInventario: { increment: 1 } },
    select: { proxInventario: true },
  });
  const codigo = "INV-" + String(empresa.proxInventario - 1).padStart(4, "0");
  const inv = await tx.inventario.create({
    data: {
      ...filtroUnidade(c),
      codigo,
      automatico: Boolean(programacaoId),
      programacaoId,
      escopo: d.escopo,
      nome: d.nome || null,
      observacao: d.observacao || null,
      criadoPorId: c.usuarioId,
      categoriaId: d.escopo === "CATEGORIA" ? d.categoriaId : null,
      secaoId: d.escopo === "SECAO" ? d.secaoId : null,
    },
    select: { id: true, codigo: true },
  });
  await tx.inventarioLinha.createMany({
    data: pares.map((p) => ({
      ...p,
      inventarioId: inv.id,
      empresaId: c.empresaId,
    })),
  });
  return inv;
}

export async function listarInventarios(
  c: ContextoUnidade,
  status?: StatusInventario,
  pagina = 1,
  limite = 20,
) {
  await validarUnidade(c, c.unidadeId);
  const where = { ...filtroUnidade(c), status };
  const [inventarios, total] = await Promise.all([
    prisma.inventario.findMany({
      where,
      orderBy: [{ criadoEm: "desc" }, { id: "desc" }],
      skip: (pagina - 1) * limite,
      take: limite,
      select: selecionarInventario,
    }),
    prisma.inventario.count({ where }),
  ]);
  const grupos = await prisma.inventarioLinha.groupBy({
    by: ["inventarioId", "status"],
    where: {
      inventarioId: { in: inventarios.map((i) => i.id) },
      empresaId: c.empresaId,
    },
    _count: { _all: true },
  });
  const progresso = new Map(
    inventarios.map((i) => [i.id, { total: 0, processadas: 0 }]),
  );
  for (const g of grupos) {
    const p = progresso.get(g.inventarioId)!;
    p.total += g._count._all;
    if (g.status !== "PENDENTE") p.processadas += g._count._all;
  }
  return {
    inventarios: inventarios.map((i) => ({ ...i, ...progresso.get(i.id)! })),
    total,
  };
}

export async function obterEscoposInventario(c: ContextoUnidade) {
  exigirPapel(c);
  await validarUnidade(c, c.unidadeId);
  const [categorias, secoes] = await Promise.all([
    prisma.categoria.findMany({
      where: { empresaId: c.empresaId, deletadoEm: null },
      select: { id: true, nome: true },
      orderBy: { nome: "asc" },
    }),
    prisma.secao.findMany({
      where: { ...filtroUnidade(c), deletadoEm: null },
      select: { id: true, nome: true, codigo: true },
      orderBy: { codigo: "asc" },
    }),
  ]);
  return {
    categorias,
    secoes: secoes.map(({ id, nome, codigo }) => ({
      id,
      nome: codigo + " · " + nome,
    })),
  };
}

export async function cancelarInventario(
  c: ContextoUnidade,
  id: string,
  justificativa: string,
) {
  exigirPapel(c);
  const motivo = validarInventario(
    justificativaObrigatoriaSchema,
    justificativa,
  );
  await prisma.$transaction(async (tx) => {
    const inv = await travarInventario(tx, c, id);
    if (inv.status === "CANCELADO") return;
    if (!abertos.includes(inv.status))
      throw new ConflitoDeDados(
        "Somente inventários em aberto podem ser cancelados.",
      );
    if (
      await tx.inventarioLinha.count({
        where: {
          empresaId: c.empresaId,
          inventarioId: id,
          ajusteStatus: "APLICADO",
        },
      })
    )
      throw new ConflitoDeDados("O inventário já tem um ajuste aplicado.");
    await tx.inventario.update({
      where: { id },
      data: {
        status: "CANCELADO",
        canceladoEm: new Date(),
        canceladoPorId: c.usuarioId,
        justificativaCancelamento: motivo,
      },
    });
  });
}
