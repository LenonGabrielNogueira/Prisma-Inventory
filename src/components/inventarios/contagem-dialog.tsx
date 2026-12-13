"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { salvarContagem } from "@/app/(app)/inventarios/actions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DialogoInventario } from "./dialogo-inventario";
import type { carregarContagem } from "@/server/services/inventario-contagem";
import { useLocale } from "next-intl";
import { lerNumeroEstrito } from "@/lib/i18n/numero";
import { casasUnidade } from "@/lib/i18n/unidades-medida";
import { CampoNumero } from "@/components/comum/campo-numero";

export type LinhaContagem = Awaited<
  ReturnType<typeof carregarContagem>
>["linhas"][number];
export function CampoQuantidade({
  unidade,
  inicial,
  locale: localeProp,
}: {
  unidade?: string;
  inicial?: string | null;
  locale?: string;
}) {
  const idioma = useLocale();
  const locale = localeProp ?? idioma;
  const decimal = new Intl.NumberFormat(locale).formatToParts(1.1).find(p=>p.type==="decimal")?.value ?? ".";
  return (
    <label className="block font-semibold">
      Quantidade{unidade ? " (" + unidade + ")" : ""}
      <CampoNumero
        name="quantidade"
        maxCasas={casasUnidade(unidade ?? "UN")}
        className="mt-1 min-h-14 text-2xl"
        required
        value={inicial ? new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(Number(inicial)) : ""}
        onChange={()=>{}}
        locale={locale}
        autoComplete="off"
      />
    </label>
  );
}

export function ContagemDialog({
  id,
  rodada,
  linha,
  fechar,
  locale: localeProp,
}: {
  id: string;
  rodada: number;
  linha: LinhaContagem;
  fechar: () => void;
  locale?: string;
}) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  const idioma = useLocale();
  const locale = localeProp ?? idioma;
  return (
    <DialogoInventario
      titulo="Registrar contagem"
      aberto
      mudar={(aberto) => {
        if (!aberto && !pendente) fechar();
      }}
    >
      <p className="mb-3 break-words text-sm">
        {linha.item.nome} · {linha.posicao?.codigo ?? "Sem posição"}
      </p>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const texto = new FormData(e.currentTarget).get("quantidade");
          const quantidade = typeof texto === "string" ? lerNumeroEstrito(texto,locale,casasUnidade(linha.item.unidadeMedida)) : null;
          if (quantidade === null) { setErro("Informe uma quantidade no formato regional correto."); return; }
          setErro("");
          iniciar(async () => {
            const r = await salvarContagem({
              id,
              linhaId: linha.id,
              rodada,
              quantidade,
            });
            if (!r.ok) {
              setErro(r.erro);
              return;
            }
            toast.success(r.data);
            fechar();
          });
        }}
      >
        <CampoQuantidade
          unidade={linha.item.unidadeMedida}
          inicial={linha.quantidadeMinha}
          locale={locale}
        />
        {erro && (
          <p role="alert" className="text-red-700">
            {erro}
          </p>
        )}
        <Button type="submit" disabled={pendente}>
          {pendente ? "Registrando…" : "Registrar contagem"}
        </Button>
      </form>
    </DialogoInventario>
  );
}
