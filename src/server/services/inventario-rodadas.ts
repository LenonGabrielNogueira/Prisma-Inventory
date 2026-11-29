import { Prisma } from "@prisma/client";
import { ConflitoDeDados, NaoEncontrado } from "@/lib/erros";
import { avaliarLinha, confirmarContagem } from "@/lib/inventario-regras";
import {
  justificativaInventarioSchema,
  rodadaSchema,
  validarInventario,
} from "@/lib/validacao/inventario";
import { prisma } from "@/server/db";
import { exigirPapel } from "@/server/permissoes";
import type { ContextoUnidade } from "@/types";
import { exigirEstadoInventario, travarInventario } from "./inventarios";

export async function encerrarRodada(
  c: ContextoUnidade,
  id: string,
  rodadaEsperada: number,
) {
  exigirPapel(c);
  const rodada = validarInventario(rodadaSchema, rodadaEsperada);
  await prisma.$transaction(
    async (tx) => {
      const inv = await travarInventario(tx, c, id);
      if (inv.status === "EM_REVISAO" && rodada <= inv.rodadaAtual) return;
      exigirEstadoInventario(inv.status, "EM_CONTAGEM");
      if (rodada < inv.rodadaAtual) return;
      if (rodada !== inv.rodadaAtual)
        throw new ConflitoDeDados("A rodada informada ainda não começou.");

      const where = { inventarioId: id, empresaId: c.empresaId };
      const faltam = await tx.inventarioLinha.count({
        where: { ...where, status: "PENDENTE" },
      });
      if (faltam)
        throw new ConflitoDeDados(
          `Ainda faltam ${faltam} linha(s) para encerrar a rodada.`,
        );
      const linhas = await tx.inventarioLinha.findMany({
        where: { ...where, status: "CONTADA" },
        select: {
          id: true,
          contagens: {
            where: {
              empresaId: c.empresaId,
              rodada: { in: [rodada, rodada - 1] },
            },
            select: { rodada: true, quantidade: true, saldoSistema: true },
          },
        },
      });
      const avaliacoes = linhas.map((l) => {
        const ultima = l.contagens.find((r) => r.rodada === rodada);
        if (!ultima)
          throw new ConflitoDeDados(
            "Uma linha está sem contagem nesta rodada.",
          );
        return {
          id: l.id,
          ...avaliarLinha(
            ultima,
            l.contagens.find((r) => r.rodada === rodada - 1),
          ),
        };
      });
      if (avaliacoes.length) {
        await tx.$executeRaw`
        UPDATE "InventarioLinha" l
        SET status = d.status::"StatusLinhaInventario", "quantidadeConfirmada" = d."quantidadeConfirmada",
          "saldoReferencia" = d."saldoReferencia", divergencia = d.divergencia,
          "confirmadaEm" = CASE WHEN d.status = 'CONFIRMADA' THEN clock_timestamp() AT TIME ZONE 'UTC' ELSE NULL END,
          "ajusteStatus" = COALESCE(d."ajusteStatus"::"AjusteLinha", 'NAO_AVALIADO'), "atualizadoEm" = clock_timestamp()
        FROM jsonb_to_recordset(${JSON.stringify(avaliacoes)}::jsonb) AS d(
          id text, status text, "quantidadeConfirmada" numeric, "saldoReferencia" numeric, divergencia numeric, "ajusteStatus" text
        )
        WHERE l.id = d.id AND l."empresaId" = ${c.empresaId} AND l."inventarioId" = ${id}`;
      }
      await tx.inventario.update({
        where: { id },
        data: avaliacoes.some((a) => a.status === "PENDENTE")
          ? { rodadaAtual: { increment: 1 } }
          : { status: "EM_REVISAO", encerradoContagemEm: new Date() },
      });
    },
    { timeout: 30000, maxWait: 15000 },
  );
}

export async function opcoesResolucaoContagem(c: ContextoUnidade, id: string) {
  exigirPapel(c);
  return prisma.$transaction(async (tx) => {
    const inv = await travarInventario(tx, c, id, true);
    if (inv.status !== "EM_CONTAGEM") return [];
    const linhas = await tx.inventarioLinha.findMany({
      where: {
        empresaId: c.empresaId,
        inventarioId: id,
        status: { in: ["PENDENTE", "CONTADA"] },
      },
      select: {
        id: true,
        item: { select: { nome: true, codigoInterno: true } },
        posicao: { select: { codigo: true } },
        _count: { select: { contagens: true } },
      },
      orderBy: [{ posicao: { codigo: "asc" } }, { item: { nome: "asc" } }],
    });
    return linhas.map((l) => ({
      id: l.id,
      nome: `${l.item.nome} #${l.item.codigoInterno} · ${l.posicao?.codigo ?? "Sem posição"}`,
      temContagem: l._count.contagens > 0,
    }));
  });
}

export async function resolverLinhaContagem(
  c: ContextoUnidade,
  id: string,
  linhaId: string,
  rodada: number,
  acao: "confirmar" | "dispensar",
  justificativa: string,
) {
  exigirPapel(c);
  const motivo = validarInventario(
    justificativaInventarioSchema,
    justificativa,
  );
  await prisma.$transaction(async (tx) => {
    const inv = await travarInventario(tx, c, id);
    exigirEstadoInventario(inv.status, "EM_CONTAGEM");
    if (inv.rodadaAtual !== rodada)
      throw new ConflitoDeDados("A rodada mudou. Atualize o inventário.");
    const linha = await tx.inventarioLinha.findFirst({
      where: { empresaId: c.empresaId, inventarioId: id, id: linhaId },
      select: {
        status: true,
        justificativa: true,
        contagens: {
          where: { empresaId: c.empresaId },
          orderBy: { rodada: "desc" },
          take: 1,
          select: { quantidade: true, saldoSistema: true },
        },
      },
    });
    if (!linha)
      throw new NaoEncontrado("Linha não encontrada neste inventário.");
    const alvo = acao === "confirmar" ? "CONFIRMADA" : "DISPENSADA";
    if (linha.status === alvo && linha.justificativa === motivo) return;
    if (linha.status !== "PENDENTE" && linha.status !== "CONTADA")
      throw new ConflitoDeDados("Esta linha já foi resolvida.");
    const ultima = linha.contagens[0];
    if (acao === "confirmar" && !ultima)
      throw new ConflitoDeDados(
        "É preciso uma contagem registrada para forçar a confirmação.",
      );
    const data: Prisma.InventarioLinhaUpdateInput =
      acao === "confirmar" && ultima
        ? confirmarContagem(ultima)
        : { status: "DISPENSADA", ajusteStatus: "IGNORADO" };
    await tx.inventarioLinha.update({
      where: { id: linhaId },
      data: {
        ...data,
        justificativa: motivo,
        confirmadaEm: acao === "confirmar" ? new Date() : null,
      },
    });
  });
}
