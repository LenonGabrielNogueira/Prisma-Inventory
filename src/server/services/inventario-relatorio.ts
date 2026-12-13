import { Prisma } from "@prisma/client";
import { ConflitoDeDados } from "@/lib/erros";
import { prisma } from "@/server/db";
import { exigirPapel } from "@/server/permissoes";
import type { ContextoUnidade } from "@/types";
import { travarInventario } from "./inventarios";
import { rotuloUsuario } from "@/lib/usuario-rotulos";

// Preserva centavos ao multiplicar e somar os maiores valores do schema.
const DecimalValor = Prisma.Decimal.clone({ precision: 40 });

const detalheLinha = {
  id: true,
  status: true,
  quantidadeConfirmada: true,
  saldoReferencia: true,
  divergencia: true,
  ajusteStatus: true,
  justificativa: true,
  erroAjuste: true,
  movimentacaoId: true,
  item: {
    select: {
      id: true,
      nome: true,
      codigoInterno: true,
      unidadeMedida: true,
      valorUnitario: true,
    },
  },
  posicao: { select: { codigo: true } },
  contagens: {
    orderBy: { rodada: "asc" },
    select: {
      rodada: true,
      quantidade: true,
      saldoSistema: true,
      atualizadoEm: true,
      usuario: { select: { nome: true, clerkId: true } },
    },
  },
} satisfies Prisma.InventarioLinhaSelect;

export async function obterRevisaoInventario(c: ContextoUnidade, id: string) {
  exigirPapel(c);
  return prisma.$transaction(
    async (tx) => {
      const inventario = await travarInventario(tx, c, id, true);
      if (
        inventario.status !== "EM_REVISAO" &&
        inventario.status !== "CONCLUIDO"
      )
        throw new ConflitoDeDados(
          "O inventário ainda não tem uma revisão disponível.",
        );

      const linhas = await tx.inventarioLinha.findMany({
        where: { empresaId: c.empresaId, inventarioId: id },
        select: {
          ...detalheLinha,
          contagens: {
            ...detalheLinha.contagens,
            where: { empresaId: c.empresaId },
          },
        },
        orderBy: [
          { posicao: { codigo: "asc" } },
          { item: { nome: "asc" } },
          { id: "asc" },
        ],
      });
      const movimentos = await tx.$queryRaw<{ id: string }[]>`
      SELECT l.id FROM "InventarioLinha" l
      JOIN LATERAL (
        SELECT cont."atualizadoEm" FROM "InventarioContagem" cont
        WHERE cont."linhaId" = l.id AND cont."empresaId" = l."empresaId"
        ORDER BY cont.rodada DESC LIMIT 1
      ) ultima ON TRUE
      WHERE l."inventarioId" = ${id} AND l."empresaId" = ${c.empresaId}
        AND EXISTS (
          SELECT 1 FROM "Movimentacao" m WHERE m."empresaId" = l."empresaId" AND m."unidadeId" = ${c.unidadeId}
            AND m."itemId" = l."itemId" AND m."criadoEm" > ultima."atualizadoEm"
            AND m."inventarioId" IS DISTINCT FROM ${id}
            AND ((m."saldoOrigemApos" IS NOT NULL AND m."posicaoOrigemId" IS NOT DISTINCT FROM l."posicaoId")
              OR (m."saldoDestinoApos" IS NOT NULL AND m."posicaoDestinoId" IS NOT DISTINCT FROM l."posicaoId"))
        )`;
      const movimentadas = new Set(movimentos.map((m) => m.id));
      let semDivergencia = 0;
      let comDivergencia = 0;
      let positivas = new Prisma.Decimal(0);
      let negativas = new Prisma.Decimal(0);
      let valorPositivo = new DecimalValor(0);
      let valorNegativo = new DecimalValor(0);
      const dados = linhas.map(
        ({
          item,
          contagens,
          saldoReferencia,
          quantidadeConfirmada,
          divergencia,
          ...l
        }) => {
          const { valorUnitario, ...descricaoItem } = item;
          const valor =
            divergencia && valorUnitario
              ? new DecimalValor(valorUnitario).mul(divergencia)
              : null;
          if (divergencia?.isZero()) semDivergencia++;
          if (divergencia && !divergencia.isZero()) {
            comDivergencia++;
            if (divergencia.gt(0)) {
              positivas = positivas.plus(divergencia);
              if (valor) valorPositivo = valorPositivo.plus(valor);
            } else {
              negativas = negativas.plus(divergencia);
              if (valor) valorNegativo = valorNegativo.plus(valor);
            }
          }
          return {
            ...l,
            item: descricaoItem,
            esperado: saldoReferencia?.toFixed() ?? null,
            contado: quantidadeConfirmada?.toFixed() ?? null,
            divergencia: divergencia?.toFixed() ?? null,
            valor: valor?.toFixed() ?? null,
            movimentadoDepois: movimentadas.has(l.id),
            historico: contagens.map((r) => ({
              rodada: r.rodada,
              contado: r.quantidade.toFixed(),
              esperado: r.saldoSistema.toFixed(),
              data: r.atualizadoEm,
              usuario: rotuloUsuario(r.usuario),
            })),
          };
        },
      );
      return {
        inventario,
        locale: c.formatoRegional ?? c.idioma ?? "pt-BR",
        moeda: c.moeda ?? "BRL",
        fusoHorario: c.fusoHorario ?? "UTC",
        linhas: dados,
        metricas: {
          total: linhas.length,
          comDivergencia,
          rodadas: inventario.rodadaAtual,
          acuracia: linhas.length ? (semDivergencia * 100) / linhas.length : 0,
          positivas: positivas.toFixed(),
          negativas: negativas.toFixed(),
          valorPositivo: valorPositivo.toFixed(),
          valorNegativo: valorNegativo.toFixed(),
        },
      };
    },
    { timeout: 30000 },
  );
}

export type RevisaoInventario = Awaited<
  ReturnType<typeof obterRevisaoInventario>
>;
