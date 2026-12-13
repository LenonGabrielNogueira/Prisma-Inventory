import { auth } from "@clerk/nextjs/server";
import { getTranslations } from "next-intl/server";
import { PreferenciasForm } from "@/components/regional/preferencias-form";
import { prisma } from "@/server/db";
import { resolverIdioma } from "@/lib/i18n/resolver-idioma";
import { headers } from "next/headers";
import type { FormatoRegional, Idioma } from "@/lib/i18n/config";
import Link from "next/link";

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
      <div className="mt-8 rounded-lg border p-4"><h2 className="font-semibold">Seus dados</h2><p className="my-2 text-sm text-slate-600">Baixe uma cópia das suas preferências, vínculos de unidade e ações registradas.</p><a className="inline-flex min-h-11 items-center underline" href="/api/privacidade/exportar">Exportar meus dados (JSON)</a><p className="mt-2 text-sm"><Link className="underline" href="/privacidade">Leia como seus dados são usados</Link></p></div>
    </main>
  );
}
