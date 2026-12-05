import { Prisma } from "@prisma/client";
import { NaoEncontrado } from "@/lib/erros";
import { prisma } from "@/server/db";
import type { Contexto, ContextoUnidade } from "@/types";

function transito(
  tx: Prisma.TransactionClient,
  empresaId: string,
  ids: string[],
) {
  return tx.$queryRaw<
    { itemId: string; unidadeId: string; total: Prisma.Decimal }[]
  >`
    SELECT l."itemId", t."unidadeDestinoId" AS "unidadeId",
      SUM(CASE WHEN t.status = 'EM_TRANSITO' THEN l."quantidadeEnviada"
        ELSE l."quantidadeEnviada" - COALESCE(l."quantidadeRecebida", 0)
          - l."quantidadePerdida" - l."quantidadeDevolvida" END) AS total
    FROM "TransferenciaItem" l
    JOIN "Transferencia" t ON t.id = l."transferenciaId" AND t."empresaId" = l."empresaId"
    JOIN "Unidade" u ON u.id = t."unidadeDestinoId" AND u."empresaId" = t."empresaId" AND u.ativa
    WHERE l."empresaId" = ${empresaId} AND l."itemId" IN (${Prisma.join(ids)})
      AND t.status IN ('EM_TRANSITO', 'COM_DIVERGENCIA')
    GROUP BY l."itemId", t."unidadeDestinoId"`;
}

export async function estoqueEntreUnidades(c: Contexto, itemId: string) {
  const { empresaId } = c;
  return prisma.$transaction(
    async (tx) => {
      const item = await tx.item.findFirst({
        where: { id: itemId, empresaId, deletadoEm: null },
        select: { id: true },
      });
      if (!item) throw new NaoEncontrado("Item não encontrado.");
      const unidades = await tx.unidade.findMany({
        where: { empresaId, ativa: true },
        select: { id: true, nome: true },
        orderBy: [{ nome: "asc" }, { id: "asc" }],
      });
      const totais = await tx.saldo.groupBy({
        by: ["unidadeId"],
        where: { empresaId, itemId, unidade: { ativa: true, empresaId } },
        _sum: { quantidade: true },
      });
      const emTransito = new Map(
        (await transito(tx, empresaId, [itemId])).map((t) => [
          t.unidadeId,
          t.total,
        ]),
      );
      const totalPorUnidade = new Map(
        totais.map((t) => [t.unidadeId, t._sum.quantidade]),
      );
      const posicoes = await tx.$queryRaw<
        {
          unidadeId: string;
          codigo: string | null;
          quantidade: Prisma.Decimal;
        }[]
      >`
      SELECT u.id AS "unidadeId", p.codigo, p.quantidade
      FROM "Unidade" u CROSS JOIN LATERAL (
        SELECT p.codigo, s.quantidade FROM "Saldo" s
        LEFT JOIN "Posicao" p ON p.id = s."posicaoId" AND p."empresaId" = s."empresaId" AND p."unidadeId" = s."unidadeId"
        WHERE s."empresaId" = ${empresaId} AND s."unidadeId" = u.id AND s."itemId" = ${itemId} AND s.quantidade > 0
        ORDER BY p.codigo NULLS FIRST, s.id LIMIT 20
      ) p WHERE u."empresaId" = ${empresaId} AND u.ativa`;
      return unidades.map((u) => ({
        ...u,
        total: totalPorUnidade.get(u.id)?.toFixed() ?? "0",
        emTransito: emTransito.get(u.id)?.toFixed() ?? "0",
        posicoes: posicoes
          .filter((p) => p.unidadeId === u.id)
          .map((p) => ({
            codigo: p.codigo ?? "Sem posição",
            quantidade: p.quantidade.toFixed(),
          })),
      }));
    },
    { isolationLevel: "RepeatableRead" },
  );
}

export async function totaisOutrasUnidades(c: ContextoUnidade, ids: string[]) {
  if (!ids.length)
    return {
      saldos: new Map<string, string>(),
      transito: new Map<string, string>(),
    };
  const [totais, pendentes] = await Promise.all([
    prisma.saldo.groupBy({
      by: ["itemId"],
      where: {
        empresaId: c.empresaId,
        itemId: { in: ids },
        unidadeId: { not: c.unidadeId },
        unidade: { ativa: true, empresaId: c.empresaId },
      },
      _sum: { quantidade: true },
    }),
    transito(prisma, c.empresaId, ids),
  ]);
  const porItem = new Map<string, Prisma.Decimal>();
  for (const p of pendentes)
    porItem.set(p.itemId, p.total.plus(porItem.get(p.itemId) ?? 0));
  return {
    saldos: new Map(
      totais.map((t) => [t.itemId, t._sum.quantidade?.toFixed() ?? "0"]),
    ),
    transito: new Map([...porItem].map(([id, total]) => [id, total.toFixed()])),
  };
}
