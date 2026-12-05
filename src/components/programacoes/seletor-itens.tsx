"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { interceptarEnter } from "@/lib/teclado";

export type OpcaoItem = { id: string; nome: string; codigoInterno: string };

export function SeletorItens({
  itens,
  selecionados,
  onChange,
}: {
  itens: OpcaoItem[];
  selecionados: string[];
  onChange: (ids: string[]) => void;
}) {
  const [busca, buscar] = useState("");
  const selecionadosSet = new Set(selecionados);
  const normalizar = (s: string) =>
    s
      .toLocaleLowerCase("pt-BR")
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "");
  const termo = normalizar(busca.trim());
  const correspondentes = itens.filter(
    (item) =>
      selecionadosSet.has(item.id) ||
      normalizar(item.nome + " " + item.codigoInterno).includes(termo),
  );

  return (
    <fieldset className="space-y-2">
      <legend>Itens específicos</legend>
      <Input
        aria-label="Buscar item por nome ou código"
        className="min-h-11"
        value={busca}
        placeholder="Nome ou código do item"
        onChange={(e) => buscar(e.target.value)}
        onKeyDown={interceptarEnter}
      />
      <p className="text-sm text-slate-600" aria-live="polite">
        {selecionados.length} de até 200 itens selecionados
      </p>
      <div className="max-h-64 overflow-y-auto rounded-lg border p-2">
        {correspondentes.length === 0 && (
          <p className="p-2 text-sm">Nenhum item encontrado.</p>
        )}
        {correspondentes.map((item) => {
          const checked = selecionadosSet.has(item.id);
          return (
            <label
              key={item.id}
              className="!flex min-h-11 items-center gap-3 px-2"
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && selecionados.length >= 200}
                onChange={() =>
                  onChange(
                    checked
                      ? selecionados.filter((id) => id !== item.id)
                      : [...selecionados, item.id],
                  )
                }
              />
              <span>
                {item.codigoInterno} · {item.nome}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
