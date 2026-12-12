import type { Prisma } from "@prisma/client";
import type { Contexto } from "@/types";

type RegistroAuditoria = {
  acao: string;
  entidade: string;
  entidadeId?: string | null;
  resumo: string;
  detalhe?: Prisma.InputJsonValue | null;
  unidadeId?: string | null;
};

/** Deve receber o cliente da transação que também executa a mutação. */
export function registrarAuditoria(
  tx: Prisma.TransactionClient,
  ctx: Contexto,
  evento: RegistroAuditoria,
) {
  return tx.eventoAuditoria.create({
    data: {
      empresaId: ctx.empresaId,
      usuarioId: ctx.usuarioId,
      acao: evento.acao,
      entidade: evento.entidade,
      entidadeId: evento.entidadeId,
      resumo: evento.resumo.slice(0, 240),
      detalhe: evento.detalhe ?? undefined,
      unidadeId: evento.unidadeId,
    },
  });
}
