import { prisma } from "@/server/db";

export const RETENCAO_AUDITORIA_DIAS = 400;

export async function removerAuditoriaVencida(agora = new Date()) {
  const limite = new Date(agora.getTime() - RETENCAO_AUDITORIA_DIAS * 86400000);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL app.retencao_auditoria = 'on'`;
    return tx.eventoAuditoria.deleteMany({ where: { criadoEm: { lt: limite } } });
  });
}
