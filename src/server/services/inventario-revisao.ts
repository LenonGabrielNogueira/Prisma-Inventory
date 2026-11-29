import { Prisma } from "@prisma/client";
import { ConflitoDeDados, mensagemErro, NaoEncontrado } from "@/lib/erros";
import { calcularDelta } from "@/lib/inventario-regras";
import {
  justificativaObrigatoriaSchema,
  justificativaOpcionalSchema,
  validarInventario,
} from "@/lib/validacao/inventario";
import { prisma } from "@/server/db";
import { exigirPapel } from "@/server/permissoes";
import type { ContextoUnidade, Resultado } from "@/types";
import {
  exigirEstadoInventario,
  obterInventario,
  travarInventario,
} from "./inventarios";
import { registrarMovimentacao } from "./movimentacoes";

const divergentes = {
  ajusteStatus: "NAO_AVALIADO",
  divergencia: { not: new Prisma.Decimal(0) },
} as const;

export async function aplicarAjuste(
  c: ContextoUnidade,
  id: string,
  linhaId: string,
  justificativa?: string,
): Promise<Resultado<string>> {
  exigirPapel(c);
  const motivo = validarInventario(justificativaOpcionalSchema, justificativa);
  const where = { id: linhaId, empresaId: c.empresaId, inventarioId: id };
  let lancando = false;
  try {
    const movimentacaoId = await prisma.$transaction(
      async (tx) => {
        const inv = await travarInventario(tx, c, id);
        const linha = await tx.inventarioLinha.findFirst({
          where,
          select: {
            itemId: true,
            posicaoId: true,
            status: true,
            ajusteStatus: true,
            movimentacaoId: true,
            quantidadeConfirmada: true,
            saldoReferencia: true,
            justificativa: true,
          },
        });
        if (!linha)
          throw new NaoEncontrado("Linha não encontrada neste inventário.");
        if (linha.ajusteStatus === "APLICADO" && linha.movimentacaoId)
          return linha.movimentacaoId;
        exigirEstadoInventario(inv.status, "EM_REVISAO");
        if (
          linha.status !== "CONFIRMADA" ||
          linha.ajusteStatus !== "NAO_AVALIADO" ||
          linha.quantidadeConfirmada === null ||
          linha.saldoReferencia === null
        )
          throw new ConflitoDeDados("Esta linha não tem ajuste pendente.");
        const delta = calcularDelta(
          linha.quantidadeConfirmada,
          linha.saldoReferencia,
        );
        if (delta.isZero())
          throw new ConflitoDeDados("Esta linha não tem divergência.");
        const positivo = delta.gt(0);
        const notas = [linha.justificativa, motivo].filter(Boolean).join(" · ");
        lancando = true;
        const m = await registrarMovimentacao(
          c,
          {
            tipo: positivo ? "AJUSTE_POSITIVO" : "AJUSTE_NEGATIVO",
            itemId: linha.itemId,
            quantidade: delta.abs().toFixed(),
            ...(positivo
              ? { posicaoDestinoId: linha.posicaoId }
              : { posicaoOrigemId: linha.posicaoId }),
            referencia: inv.codigo,
            justificativa: `Inventário ${inv.codigo}: contagem confirmada${notas ? ". " + notas : ""}`,
            chaveIdempotencia: "inventario:" + linhaId,
          },
          { inventarioId: id, tx },
        );
        await tx.inventarioLinha.update({
          where: { id: linhaId },
          data: {
            ajusteStatus: "APLICADO",
            movimentacaoId: m.id,
            erroAjuste: null,
            justificativa: notas || null,
          },
        });
        return m.id;
      },
      { timeout: 30000, maxWait: 15000 },
    );
    return { ok: true, data: movimentacaoId };
  } catch (e) {
    if (!lancando) throw e;
    const erro = mensagemErro(e);
    // A transação do lançamento já foi revertida. Um retry que resolveu a linha prevalece.
    await prisma.$transaction(async (tx) => {
      const inv = await travarInventario(tx, c, id);
      if (inv.status === "EM_REVISAO")
        await tx.inventarioLinha.updateMany({
          where: { ...where, ...divergentes },
          data: { erroAjuste: erro },
        });
    });
    return { ok: false, erro };
  }
}

export async function aplicarTodosAjustes(
  c: ContextoUnidade,
  id: string,
  pagina?: { apos?: string; limite: number },
) {
  exigirPapel(c);
  const inv = await obterInventario(c, id);
  exigirEstadoInventario(inv.status, "EM_REVISAO");
  const linhas = await prisma.inventarioLinha.findMany({
    where: {
      inventarioId: id,
      empresaId: c.empresaId,
      ...divergentes,
      id: pagina?.apos ? { gt: pagina.apos } : undefined,
    },
    select: { id: true },
    orderBy: { id: "asc" },
    take: pagina ? pagina.limite + 1 : undefined,
  });
  const lote = pagina ? linhas.slice(0, pagina.limite) : linhas;
  const proximo =
    linhas.length > lote.length ? (lote.at(-1)?.id ?? null) : null;
  let sucessos = 0;
  const falhas: { linhaId: string; erro: string }[] = [];
  for (const linha of lote) {
    try {
      const r = await aplicarAjuste(c, id, linha.id);
      if (r.ok) sucessos++;
      else falhas.push({ linhaId: linha.id, erro: r.erro });
    } catch (e) {
      falhas.push({ linhaId: linha.id, erro: mensagemErro(e) });
    }
  }
  return { sucessos, falhas, proximo };
}

export async function ignorarAjuste(
  c: ContextoUnidade,
  id: string,
  linhaId: string,
  justificativa: string,
) {
  exigirPapel(c);
  const motivo = validarInventario(
    justificativaObrigatoriaSchema,
    justificativa,
  );
  await prisma.$transaction(async (tx) => {
    const inv = await travarInventario(tx, c, id);
    exigirEstadoInventario(inv.status, "EM_REVISAO");
    const linha = await tx.inventarioLinha.findFirst({
      where: { id: linhaId, inventarioId: id, empresaId: c.empresaId },
      select: { ajusteStatus: true, divergencia: true, justificativa: true },
    });
    if (!linha)
      throw new NaoEncontrado("Linha não encontrada neste inventário.");
    if (
      linha.ajusteStatus === "IGNORADO" &&
      linha.divergencia &&
      !linha.divergencia.isZero()
    )
      return;
    if (
      linha.ajusteStatus !== "NAO_AVALIADO" ||
      !linha.divergencia ||
      linha.divergencia.isZero()
    )
      throw new ConflitoDeDados("Esta linha não tem ajuste pendente.");
    await tx.inventarioLinha.update({
      where: { id: linhaId },
      data: {
        ajusteStatus: "IGNORADO",
        justificativa: [linha.justificativa, motivo]
          .filter(Boolean)
          .join(" · "),
        erroAjuste: null,
      },
    });
  });
}

export async function concluirInventario(c: ContextoUnidade, id: string) {
  exigirPapel(c);
  await prisma.$transaction(async (tx) => {
    const inv = await travarInventario(tx, c, id);
    if (inv.status === "CONCLUIDO") return;
    exigirEstadoInventario(inv.status, "EM_REVISAO");
    const faltam = await tx.inventarioLinha.count({
      where: { inventarioId: id, empresaId: c.empresaId, ...divergentes },
    });
    if (faltam)
      throw new ConflitoDeDados(
        `Resolva ${faltam} ajuste(s) antes de concluir.`,
      );
    await tx.inventario.update({
      where: { id },
      data: {
        status: "CONCLUIDO",
        concluidoEm: new Date(),
        concluidoPorId: c.usuarioId,
      },
    });
  });
}
