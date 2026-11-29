"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { EscopoInventario } from "@prisma/client";
import {
  iniciarInventario,
  preverLinhas,
} from "@/app/(app)/inventarios/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { nomesEscopo } from "@/lib/inventario-rotulos";

import {
  SeletorItens,
  type OpcaoItem,
} from "@/components/programacoes/seletor-itens";

type Opcao = { id: string; nome: string };
export function InventarioForm({
  categorias,
  secoes,
  itens,
}: {
  categorias: Opcao[];
  secoes: Opcao[];
  itens: OpcaoItem[];
}) {
  const router = useRouter();
  const [escopo, setEscopo] = useState<EscopoInventario>("GERAL");
  const [itemIds, selecionarItens] = useState<string[]>([]);
  const [previsao, setPrevisao] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, iniciar] = useTransition();
  return (
    <form
      className="formulario"
      onSubmit={(e) => {
        e.preventDefault();
        const f = {
          ...Object.fromEntries(new FormData(e.currentTarget)),
          itemIds,
        };
        setErro("");
        iniciar(async () => {
          if (previsao === null) {
            const r = await preverLinhas(f);
            if (r.ok) setPrevisao(r.data);
            else setErro(r.erro);
            return;
          }
          const r = await iniciarInventario(f);
          if (!r.ok) {
            setErro(r.erro);
            return;
          }
          toast.success("Inventário criado.");
          router.push("/inventarios/" + r.data.id);
        });
      }}
    >
      <fieldset disabled={ocupado} className="space-y-4">
        <label>
          Escopo
          <select
            name="escopo"
            value={escopo}
            onChange={(e) => {
              setEscopo(e.target.value as EscopoInventario);
              setPrevisao(null);
              setErro("");
            }}
          >
            {Object.entries(nomesEscopo).map(([valor, nome]) => (
              <option key={valor} value={valor}>
                {nome}
              </option>
            ))}
          </select>
        </label>
        {(escopo === "CATEGORIA" || escopo === "SECAO") && (
          <label key={escopo}>
            {nomesEscopo[escopo]}
            <select
              name={escopo === "CATEGORIA" ? "categoriaId" : "secaoId"}
              defaultValue=""
              required
              onChange={() => {
                setPrevisao(null);
                setErro("");
              }}
            >
              <option value="" disabled>
                Selecione…
              </option>
              {(escopo === "CATEGORIA" ? categorias : secoes).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nome}
                </option>
              ))}
            </select>
          </label>
        )}
        {escopo === "ITENS" && (
          <SeletorItens
            itens={itens}
            selecionados={itemIds}
            onChange={(ids) => {
              selecionarItens(ids);
              setPrevisao(null);
              setErro("");
            }}
          />
        )}
        <label>
          Nome <Input name="nome" maxLength={120} />
        </label>
        <label>
          Observação <textarea name="observacao" maxLength={2000} />
        </label>
        {previsao !== null && (
          <p role="status">
            {previsao === 0
              ? "Nenhuma linha será gerada para este escopo."
              : previsao === 1
                ? "1 linha prevista para contagem."
                : `${previsao.toLocaleString("pt-BR")} linhas previstas para contagem.`}
          </p>
        )}
        {erro && (
          <p role="alert" className="text-red-700">
            {erro}
          </p>
        )}
        <Button disabled={previsao === 0}>
          {ocupado
            ? "Aguarde…"
            : previsao === null
              ? "Calcular linhas"
              : "Confirmar inventário"}
        </Button>
      </fieldset>
    </form>
  );
}
