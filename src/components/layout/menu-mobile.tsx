"use client";

import type { Papel } from "@prisma/client";
import * as Dialog from "@radix-ui/react-dialog";
import { Building2, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { gruposNavegacao, navegacao } from "./navegacao";
import { SeletorUnidade, type SeletorUnidadeProps } from "./seletor-unidade";

export function MenuMobile({
  papel,
  seletorUnidade,
}: {
  papel: Papel;
  seletorUnidade: SeletorUnidadeProps;
}) {
  const [aberto, setAberto] = useState(false);
  const caminho = usePathname();

  useEffect(() => setAberto(false), [caminho]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    function fecharNoDesktop() {
      if (desktop.matches) setAberto(false);
    }
    desktop.addEventListener("change", fecharNoDesktop);
    return () => desktop.removeEventListener("change", fecharNoDesktop);
  }, []);

  const itens = navegacao.filter(
    (item) => !item.papeis || item.papeis.includes(papel),
  );

  function renderizarItem({
    href,
    nome,
    nomeMobile,
    icone: Icone,
  }: (typeof itens)[number]) {
    const ativo = caminho === href || caminho.startsWith(href + "/");
    return (
      <Dialog.Close key={href} asChild>
        <Link
          href={href}
          aria-current={ativo ? "page" : undefined}
          className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${ativo ? "bg-emerald-50 text-emerald-800" : "text-slate-700 hover:bg-slate-50"}`}
        >
          <Icone size={19} aria-hidden="true" />
          {nomeMobile ?? nome}
        </Link>
      </Dialog.Close>
    );
  }

  return (
    <Dialog.Root open={aberto} onOpenChange={setAberto}>
      <Dialog.Trigger
        aria-label="Abrir menu"
        className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden"
      >
        <Menu size={24} aria-hidden="true" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 w-[min(85vw,320px)] overflow-y-auto overscroll-contain bg-white pl-[max(1rem,env(safe-area-inset-left))] pr-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl motion-safe:data-[state=open]:animate-[menu-mobile-entrar_200ms_ease-out] motion-safe:data-[state=closed]:animate-[menu-mobile-sair_150ms_ease-in] lg:hidden"
        >
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="text-lg font-bold">Menu</Dialog.Title>
            <Dialog.Close
              aria-label="Fechar menu"
              className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <X size={22} aria-hidden="true" />
            </Dialog.Close>
          </div>

          <div className="mb-4 space-y-3 border-b pb-4">
            <Dialog.Close asChild>
              <Link
                href="/selecionar-empresa"
                className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Building2 size={19} aria-hidden="true" />
                Trocar de empresa
              </Link>
            </Dialog.Close>
            <SeletorUnidade
              {...seletorUnidade}
              onSelecionar={() => setAberto(false)}
            />
          </div>

          <nav aria-label="Navegação principal" className="space-y-4">
            {gruposNavegacao.map((grupo) => {
              const itensDoGrupo = itens.filter((item) => item.grupo === grupo);
              if (!itensDoGrupo.length) return null;
              return (
                <div key={grupo}>
                  <p className="px-3 text-xs font-semibold text-slate-500">
                    {grupo}
                  </p>
                  {itensDoGrupo.map(renderizarItem)}
                </div>
              );
            })}
            {itens.filter((item) => !item.grupo).map(renderizarItem)}
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
