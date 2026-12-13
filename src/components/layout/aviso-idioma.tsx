"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { dispensarAvisoIdioma, salvarIdioma } from "@/app/preferencias/actions";
import type { Idioma } from "@/lib/i18n/config";

export function AvisoIdioma({ idioma }: { idioma: Idioma }) {
  const t = useTranslations("comum");
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const nome = idioma === "en" ? "English" : "Português (Brasil)";
  return (
    <aside className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-lg" aria-live="polite">
      <span>{t("VerEm", { idioma: nome })}</span>
      <div className="flex items-center gap-2">
        <button className="min-h-11 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white" disabled={pendente} onClick={() => iniciar(async () => { await salvarIdioma(idioma); router.refresh(); })}>{t("TrocarIdioma")}</button>
        <button className="min-h-11 rounded-lg px-3 text-sm text-slate-600" onClick={() => iniciar(async () => { await dispensarAvisoIdioma(idioma); router.refresh(); })}>{t("Dispensar")}</button>
      </div>
    </aside>
  );
}
