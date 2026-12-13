import { auth, clerkClient } from "@clerk/nextjs/server";
import { SemPermissao } from "@/lib/erros";
import { contextoDaIdentidade } from "./services/identidade";
import { cache } from "react";
import { prisma } from "./db";
import { cookies } from "next/headers";
import { COOKIE_UNIDADE } from "./unidade-atual";
import { getLocale } from "next-intl/server";
export const getContexto = cache(async function getContexto() {
  const sessao = await auth();
  if (!sessao.userId || !sessao.orgId)
    throw new SemPermissao("Entre e selecione uma empresa.");
  const client = await clerkClient();
  // Confere a associação atual, inclusive após revogação, sem confiar em papéis enviados pelo cliente.
  const membros = await client.organizations.getOrganizationMembershipList({
    organizationId: sessao.orgId,
    userId: [sessao.userId],
    limit: 1,
  });
  const membro = membros.data[0];
  if (!membro) throw new SemPermissao();
  const org = await client.organizations.getOrganization({
    organizationId: sessao.orgId,
  });
  const base = await contextoDaIdentidade(
    sessao.orgId,
    sessao.userId,
    membro.role,
    org.name,
    [membro.publicUserData?.firstName, membro.publicUserData?.lastName]
      .filter(Boolean)
      .join(" ") || undefined,
  );
  const [empresa, preferencia] = await Promise.all([
    prisma.empresa.findUniqueOrThrow({ where: { clerkOrgId: sessao.orgId }, select: { idiomaPadrao: true, moeda: true, unidades: { where: { ativa: true }, select: { id: true, fusoHorario: true }, orderBy: [{ nome: "asc" }, { id: "asc" }] } } }),
    prisma.preferenciaUsuario.findUnique({ where: { clerkId: sessao.userId }, select: { idioma: true, formatoRegional: true } }),
  ]);
  const cookieUnidade = (await cookies()).get(COOKIE_UNIDADE)?.value;
  const unidade = empresa.unidades.find(u => u.id === cookieUnidade && base.unidadesPermitidas?.some(p => p.id === u.id))
    ?? empresa.unidades.find(u => base.unidadesPermitidas?.some(p => p.id === u.id));
  const idioma = preferencia?.idioma ?? await getLocale();
  return { ...base, idioma, formatoRegional: preferencia?.formatoRegional ?? idioma, moeda: empresa.moeda, fusoHorario: unidade?.fusoHorario ?? "America/Sao_Paulo" };
});
