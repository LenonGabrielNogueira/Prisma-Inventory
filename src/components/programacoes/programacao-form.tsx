"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type {
  EscopoInventario,
  Recorrencia,
  TipoProgramacao,
} from "@prisma/client";
import { salvarProgramacao } from "@/app/(app)/programacoes/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { nomesEscopo } from "@/lib/inventario-rotulos";
import { nomesRecorrencia } from "@/lib/validacao/programacao";
import { SeletorItens, type OpcaoItem } from "./seletor-itens";

type Opcao = { id: string; nome: string };
type Inicial = {
  id: string;
  nome: string;
  descricao: string | null;
  escopo: EscopoInventario;
  recorrencia: Recorrencia;
  categoriaId: string | null;
  secaoId: string | null;
  usarAltoValor: boolean;
  data: string;
  itemIds: string[];
};

export function ProgramacaoForm({
  tipo,
  inicial,
  categorias,
  secoes,
  itens,
  minimo,
}: {
  tipo: TipoProgramacao;
  inicial?: Inicial;
  categorias: Opcao[];
  secoes: Opcao[];
  itens: OpcaoItem[];
  minimo: string;
}) {
  const router = useRouter();
  const rotativo = tipo === "ROTATIVO";
  const [escopo, setEscopo] = useState<EscopoInventario>(
    inicial?.escopo ?? (rotativo ? "ITENS" : "GERAL"),
  );
  const [altoValor, setAltoValor] = useState(inicial?.usarAltoValor ?? false);
  const [itemIds, setItemIds] = useState(inicial?.itemIds ?? []);
  const [erro, setErro] = useState("");
  const [ocupado, iniciar] = useTransition();

  return (
    <form
      className="formulario"
      onSubmit={(e) => {
        e.preventDefault();
        const dados = Object.fromEntries(new FormData(e.currentTarget));
        setErro("");
        iniciar(async () => {
          const r = await salvarProgramacao(inicial?.id ?? null, {
            ...dados,
            tipo,
            escopo,
            usarAltoValor: altoValor,
            itemIds: altoValor ? [] : itemIds,
          });
          if (!r.ok) return setErro(r.erro);
          toast.success("Programação salva.");
          router.push("/programacoes/" + r.data);
          router.refresh();
        });
      }}
    >
      <fieldset disabled={ocupado} className="space-y-4">
        <label>
          Nome{" "}
          <Input
            required
            name="nome"
            maxLength={100}
            defaultValue={inicial?.nome}
            className="min-h-11"
          />
        </label>
        <label>
          Descrição{" "}
          <textarea
            name="descricao"
            maxLength={2000}
            defaultValue={inicial?.descricao ?? ""}
          />
        </label>
        <label>
          Recorrência
          <select
            className="min-h-11"
            name="recorrencia"
            defaultValue={inicial?.recorrencia ?? "SEMANAL"}
          >
            {Object.entries(nomesRecorrencia)
              .filter(([valor]) => !rotativo || valor !== "UNICA")
              .map(([valor, nome]) => (
                <option key={valor} value={valor}>
                  {nome}
                </option>
              ))}
          </select>
        </label>
        <label>
          Próxima execução (horário de São Paulo)
          <Input
            className="min-h-11"
            type="datetime-local"
            name="proximaExecucao"
            min={minimo}
            defaultValue={inicial?.data}
            required
          />
        </label>
        {inicial || rotativo ? (
          <p>Escopo · {nomesEscopo[escopo]}</p>
        ) : (
          <label>
            Escopo
            <select
              className="min-h-11"
              value={escopo}
              onChange={(e) => setEscopo(e.target.value as EscopoInventario)}
            >
              <option value="GERAL">{nomesEscopo.GERAL}</option>
              <option value="CATEGORIA">{nomesEscopo.CATEGORIA}</option>
              <option value="SECAO">{nomesEscopo.SECAO}</option>
            </select>
          </label>
        )}
        {(escopo === "CATEGORIA" || escopo === "SECAO") && (
          <label key={escopo}>
            {nomesEscopo[escopo]}
            <select
              className="min-h-11"
              name={escopo === "CATEGORIA" ? "categoriaId" : "secaoId"}
              required
              defaultValue={
                (escopo === "CATEGORIA"
                  ? inicial?.categoriaId
                  : inicial?.secaoId) ?? ""
              }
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
        {rotativo && (
          <label className="!flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              checked={altoValor}
              onChange={(e) => {
                setAltoValor(e.target.checked);
                if (e.target.checked) setItemIds([]);
              }}
            />
            Todos os itens de alto valor
          </label>
        )}
        {rotativo && !altoValor && (
          <SeletorItens
            itens={itens}
            selecionados={itemIds}
            onChange={setItemIds}
          />
        )}
        {erro && (
          <p role="alert" className="text-red-700">
            {erro}
          </p>
        )}
        <Button className="min-h-11">
          {ocupado ? "Salvando…" : "Salvar programação"}
        </Button>
      </fieldset>
    </form>
  );
}
