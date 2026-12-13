"use client";

import { Globe2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { salvarIdioma } from "@/app/preferencias/actions";
import type { Idioma } from "@/lib/i18n/config";

export function SeletorIdioma() {
  const locale = useLocale() as Idioma;
  const t = useTranslations("comum");
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <label className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-slate-700">
      <Globe2 size={18} aria-hidden="true" />
      <span className="sr-only">{t("SelecionarIdioma")}</span>
      <select
        aria-label={t("SelecionarIdioma")}
        value={locale}
        disabled={pendente}
        className="min-h-11 max-w-40 bg-transparent"
        onChange={(event) => {
          const idioma = event.target.value as Idioma;
          iniciar(async () => {
            const resultado = await salvarIdioma(idioma);
            if (resultado.ok) router.refresh();
          });
        }}
      >
        <option value="pt-BR">Português (Brasil)</option>
        <option value="en">English</option>
      </select>
    </label>
  );
}
