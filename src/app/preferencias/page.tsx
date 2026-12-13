import { auth } from "@clerk/nextjs/server";
import { getTranslations } from "next-intl/server";
import { PreferenciasForm } from "@/components/regional/preferencias-form";
import { prisma } from "@/server/db";
import { resolverIdioma } from "@/lib/i18n/resolver-idioma";
import { headers } from "next/headers";
import type { FormatoRegional, Idioma } from "@/lib/i18n/config";

export default async function PaginaPreferencias() {
  const [sessao, cabecalhos, t] = await Promise.all([auth(), headers(), getTranslations("preferencias")]);
  const preferencia = sessao.userId
    ? await prisma.preferenciaUsuario.findUnique({ where: { clerkId: sessao.userId } })
    : null;
  const resolvido = resolverIdioma({
    preferencia,
    acceptLanguage: cabecalhos.get("accept-language"),
  });
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-8">
      <h1 className="text-2xl font-bold">{t("Titulo")}</h1>
      <p className="mt-2 mb-8 text-slate-600">{t("Descricao")}</p>
      <PreferenciasForm
        idiomaInicial={resolvido.idioma as Idioma}
        formatoInicial={(preferencia?.formatoRegional ?? resolvido.formatoRegional) as FormatoRegional}
      />
    </main>
  );
}
