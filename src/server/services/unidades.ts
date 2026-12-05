import { prisma } from "@/server/db";
import type { Contexto } from "@/types";
import { exigirPapel } from "@/server/permissoes";
import { ConflitoDeDados, NaoEncontrado } from "@/lib/erros";
import type { ContextoUnidade } from "@/types";
export async function validarUnidade(
  c: Contexto,
  unidadeId: string,
): Promise<ContextoUnidade> {
  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, empresaId: c.empresaId, ativa: true },
  });
  if (!unidade)
    throw new NaoEncontrado("Selecione uma unidade ativa da sua empresa.");
  return { ...c, unidadeId: unidade.id };
}
export const listarUnidades = (c: Contexto, limite?: number) =>
  prisma.unidade.findMany({
    where: { empresaId: c.empresaId },
    orderBy: [{ nome: "asc" }, { id: "asc" }],
    take: limite,
  });
export async function salvarUnidade(
  c: Contexto,
  dados: { nome: string; cnpj?: string; ativa: boolean },
  id?: string,
) {
  exigirPapel(c);
  if (!id)
    return prisma.unidade.create({
      data: { ...dados, empresaId: c.empresaId },
    });
  return prisma.$transaction(async (tx) => {
    if (!dados.ativa) {
      const [unidade] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Unidade" WHERE id = ${id} AND "empresaId" = ${c.empresaId} FOR NO KEY UPDATE`;
      if (!unidade) throw new NaoEncontrado();
      const pendente = await tx.transferencia.findFirst({
        where: {
          empresaId: c.empresaId,
          status: { in: ["EM_TRANSITO", "COM_DIVERGENCIA"] },
          OR: [{ unidadeOrigemId: id }, { unidadeDestinoId: id }],
        },
        select: { id: true },
      });
      if (pendente)
        throw new ConflitoDeDados(
          "A unidade tem transferências em trânsito ou com divergência.",
        );
    }
    const r = await tx.unidade.updateMany({
      where: { id, empresaId: c.empresaId },
      data: dados,
    });
    if (!r.count) throw new NaoEncontrado();
  });
}
