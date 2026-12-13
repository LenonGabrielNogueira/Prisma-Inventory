import { getRequestConfig } from "next-intl/server";
import { auth } from "@clerk/nextjs/server";
import { cookies, headers } from "next/headers";
import { prisma } from "@/server/db";
import { resolverIdioma } from "@/lib/i18n/resolver-idioma";
import { catalogos } from "./catalogos";
import { pseudoLocalizar } from "@/lib/i18n/pseudo-locale";

export default getRequestConfig(async () => {
  const [sessao, jar, cabecalhos] = await Promise.all([auth(), cookies(), headers()]);
  const empresa = sessao.orgId
    ? await prisma.empresa.findUnique({
        where: { clerkOrgId: sessao.orgId },
        select: { idiomaPadrao: true },
      })
    : null;
  const preferencia = sessao.userId
    ? await prisma.preferenciaUsuario.findUnique({
        where: { clerkId: sessao.userId },
        select: { idioma: true, formatoRegional: true },
      })
    : null;
  const resolvido = resolverIdioma({
    preferencia,
    cookie: jar.get("idioma")?.value,
    acceptLanguage: cabecalhos.get("accept-language"),
    padraoEmpresa: empresa?.idiomaPadrao,
  });
  return {
    locale: resolvido.idioma,
    messages: process.env.NODE_ENV === "development" && jar.get("pseudo-locale")?.value === "on"
      ? pseudoLocalizar(catalogos[resolvido.idioma])
      : catalogos[resolvido.idioma],
    timeZone: "America/Sao_Paulo",
  };
});
