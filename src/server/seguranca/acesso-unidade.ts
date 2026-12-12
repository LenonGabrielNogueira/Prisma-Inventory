import { NaoEncontrado } from "@/lib/erros";
import { prisma } from "@/server/db";
import type { Contexto, ContextoUnidade } from "@/types";

export async function listarUnidadesPermitidas(ctx: Contexto) {
  if (ctx.unidadesPermitidas) return ctx.unidadesPermitidas;
  return prisma.unidade.findMany({
    where: {
      empresaId: ctx.empresaId,
      ativa: true,
      ...(ctx.papel === "ADMIN"
        ? {}
        : { usuariosVinculados: { some: { usuarioId: ctx.usuarioId, empresaId: ctx.empresaId } } }),
    },
    select: { id: true, nome: true },
    orderBy: [{ nome: "asc" }, { id: "asc" }],
  });
}

export async function exigirAcessoUnidade(
  ctx: Contexto,
  unidadeId: string,
): Promise<ContextoUnidade> {
  const permitida = (await listarUnidadesPermitidas(ctx)).some(
    (unidade) => unidade.id === unidadeId,
  );
  if (!permitida) throw new NaoEncontrado();
  return { ...ctx, unidadeId };
}
