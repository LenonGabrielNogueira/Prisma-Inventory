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
        select: { id: true, idiomaPadrao: true },
      })
    : null;
  const preferencia = sessao.userId
    ? await prisma.preferenciaUsuario.findUnique({
        where: { clerkId: sessao.userId },
        select: { idioma: true, formatoRegional: true },
      })
    : null;
  const usuario = sessao.userId && empresa ? await prisma.usuario.findUnique({ where: { clerkId_empresaId: { clerkId: sessao.userId, empresaId: empresa.id } }, select: { id: true, papel: true } }) : null;
  const unidades = empresa ? await prisma.unidade.findMany({ where: { empresaId: empresa.id, ativa: true, ...(usuario?.papel === "ADMIN" ? {} : { usuariosVinculados: { some: { usuarioId: usuario?.id ?? "", empresaId: empresa.id } } }) }, select: { id: true, fusoHorario: true }, orderBy: [{ nome: "asc" }, { id: "asc" }] }) : [];
  const selecionada = jar.get("inventario-unidade")?.value;
  const fusoHorario = unidades.find(u => u.id === selecionada)?.fusoHorario ?? unidades[0]?.fusoHorario ?? "UTC";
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
    timeZone: fusoHorario,
  };
});
