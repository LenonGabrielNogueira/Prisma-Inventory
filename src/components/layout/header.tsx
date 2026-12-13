"use client";

import type { Papel } from "@prisma/client";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { OrganizationSwitcher, UserButton } from "@clerk/nextjs";
import { ScanLine, Search } from "lucide-react";
import { MenuMobile } from "./menu-mobile";
import { SeletorUnidade, type SeletorUnidadeProps } from "./seletor-unidade";
import { SeletorIdioma } from "./seletor-idioma";
import { useTranslations } from "next-intl";

export function Header({
  seletorUnidade,
  papel,
}: {
  seletorUnidade: SeletorUnidadeProps;
  papel: Papel;
}) {
  const router = useRouter();
  const t = useTranslations("menu");
  const comum = useTranslations("comum");
  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        router.push("/busca");
      }
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [router]);

  return (
    <header className="sticky top-0 z-10 flex items-center gap-2 border-b bg-white/95 px-3 py-2 backdrop-blur sm:px-8 lg:min-h-20 lg:flex-wrap lg:justify-between lg:gap-3 lg:py-3">
      <MenuMobile papel={papel} seletorUnidade={seletorUnidade} />
      <span className="min-w-0 flex-1 truncate font-bold lg:hidden">
        {comum("Marca")}
      </span>
      <Link
        href="/busca"
        className="hidden min-h-11 items-center gap-3 text-sm text-slate-500 lg:flex"
      >
        <Search size={19} />
        <span>{t("Pesquisar")}</span>
        <kbd className="rounded border px-1.5 text-[10px]">Ctrl K</kbd>
      </Link>
      <div className="flex items-center lg:min-w-0 lg:max-w-full lg:flex-wrap lg:gap-3">
        <Link
          href="/busca"
          aria-label={t("Busca")}
          className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden"
        >
          <Search size={20} aria-hidden="true" />
        </Link>
        <Link
          href="/escanear"
          aria-label={t("Escanear")}
          className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden"
        >
          <ScanLine size={20} aria-hidden="true" />
        </Link>
        <div className="hidden lg:contents">
          <SeletorIdioma />
          <SeletorUnidade {...seletorUnidade} />
          <OrganizationSwitcher
            hidePersonal
            afterSelectOrganizationUrl="/dashboard"
            afterCreateOrganizationUrl="/dashboard"
          />
        </div>
        <UserButton />
      </div>
    </header>
  );
}
