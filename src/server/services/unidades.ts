import { prisma } from "@/server/db";
import type { Contexto } from "@/types";
import { exigirPapel } from "@/server/permissoes";
import { ConflitoDeDados, NaoEncontrado } from "@/lib/erros";
import type { ContextoUnidade } from "@/types";
import {
  exigirAcessoUnidade,
  listarUnidadesPermitidas,
} from "@/server/seguranca/acesso-unidade";
export async function validarUnidade(
  c: Contexto,
  unidadeId: string,
): Promise<ContextoUnidade> {
  return exigirAcessoUnidade(c, unidadeId);
}
export const listarUnidades = async (c: Contexto, limite?: number) => {
  const permitidas = c.papel === "ADMIN"
    ? undefined
    : (await listarUnidadesPermitidas(c)).map((u) => u.id);
  return prisma.unidade.findMany({
    where: {
      empresaId: c.empresaId,
      ...(permitidas ? { id: { in: permitidas } } : {}),
    },
    orderBy: [{ nome: "asc" }, { id: "asc" }],
    take: limite,
  });
};
export async function salvarUnidade(
  c: Contexto,
  dados: { nome: string; cnpj?: string; ativa: boolean },
  id?: string,
) {
  exigirPapel(c, ["ADMIN"]);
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
