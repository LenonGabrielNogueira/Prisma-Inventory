import { prisma } from "@/server/db";
import { exigirPapel } from "@/server/permissoes";
import { registrarAuditoria } from "@/server/seguranca/auditoria";
import { ehIdioma } from "@/lib/i18n/config";
import { ehMoeda } from "@/lib/i18n/moeda";
import type { Contexto } from "@/types";
import { AppError } from "@/lib/erros";

export async function salvarConfiguracaoRegional(c: Contexto, d: { idiomaPadrao: string; moeda: string; confirmarMoeda?: string }) {
  exigirPapel(c, ["ADMIN"]);
  if (!ehIdioma(d.idiomaPadrao) || !ehMoeda(d.moeda)) throw new AppError("Idioma ou moeda inválidos.");
  const empresa = await prisma.empresa.findUniqueOrThrow({ where: { id: c.empresaId }, select: { moeda: true } });
  const quantidade = d.moeda !== empresa.moeda ? await prisma.item.count({ where: { empresaId: c.empresaId, valorUnitario: { not: null } } }) : 0;
  if (quantidade && !["ALTERAR MOEDA","CHANGE CURRENCY"].includes(d.confirmarMoeda ?? "")) throw new AppError("Digite a confirmação indicada para trocar a moeda. Os valores cadastrados não serão convertidos.");
  await prisma.$transaction(async tx => {
    await tx.empresa.update({ where: { id: c.empresaId }, data: { idiomaPadrao: d.idiomaPadrao, moeda: d.moeda } });
    if (d.moeda !== empresa.moeda) await registrarAuditoria(tx, c, { acao: "CONFIGURACAO_REGIONAL", entidade: "Empresa", resumo: `Moeda alterada de ${empresa.moeda} para ${d.moeda}; valores não convertidos.` });
  });
}
export async function confirmarConfiguracaoRegional(c: Contexto) {
  exigirPapel(c, ["ADMIN"]);
  await prisma.empresa.updateMany({ where: { id: c.empresaId, configuracaoRegionalConfirmadaEm: null }, data: { configuracaoRegionalConfirmadaEm: new Date() } });
}
