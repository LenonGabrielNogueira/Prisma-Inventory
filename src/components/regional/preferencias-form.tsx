"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { salvarPreferencias } from "@/app/preferencias/actions";
import { formatosRegionais, type FormatoRegional, type Idioma } from "@/lib/i18n/config";

const nomesFormato: Record<FormatoRegional, string> = {
  "pt-BR": "Português (Brasil)", "en-US": "English (United States)",
  "en-GB": "English (United Kingdom)", "es-ES": "Español (España)",
  "es-MX": "Español (México)", "de-DE": "Deutsch (Deutschland)",
  "fr-FR": "Français (France)", "it-IT": "Italiano (Italia)",
};

export function PreferenciasForm({
  idiomaInicial,
  formatoInicial,
}: {
  idiomaInicial: Idioma;
  formatoInicial: FormatoRegional;
}) {
  const t = useTranslations("preferencias");
  const locale = useLocale() as Idioma;
  const [idioma, setIdioma] = useState<Idioma>(idiomaInicial);
  const [formatoRegional, setFormatoRegional] = useState<FormatoRegional>(formatoInicial);
  const [erro, setErro] = useState(false);
  const [pendente, iniciar] = useTransition();
  const router = useRouter();
  return (
    <form
      className="max-w-xl space-y-6"
      action={() => iniciar(async () => {
        const resultado = await salvarPreferencias({ idioma, formatoRegional });
        setErro(!resultado.ok);
        if (resultado.ok) router.refresh();
      })}
    >
      <label className="block space-y-2">
        <span className="font-medium">{t("Idioma")}</span>
        <select className="min-h-11 w-full rounded-lg border px-3" value={idioma} onChange={(e) => setIdioma(e.target.value as Idioma)}>
          <option value="pt-BR">Português (Brasil)</option>
          <option value="en">English</option>
        </select>
      </label>
      <label className="block space-y-2">
        <span className="font-medium">{t("FormatoRegional")}</span>
        <select className="min-h-11 w-full rounded-lg border px-3" value={formatoRegional} onChange={(e) => setFormatoRegional(e.target.value as FormatoRegional)}>
          {formatosRegionais.map((formato) => <option key={formato} value={formato}>{nomesFormato[formato]}</option>)}
        </select>
      </label>
      {erro && <p role="alert" className="text-sm text-red-700">{t("Erro")}</p>}
      <button disabled={pendente} className="min-h-11 rounded-lg bg-emerald-700 px-5 font-semibold text-white disabled:opacity-60">
        {pendente ? t("Salvando") : t("Salvar")}
      </button>
      <p className="text-sm text-slate-500">{t("AplicacaoImediata", { idioma: locale })}</p>
    </form>
  );
}
