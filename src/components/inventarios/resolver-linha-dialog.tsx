"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { gerenciarInventario } from "@/app/(app)/inventarios/actions";
import { DialogoInventario } from "./dialogo-inventario";

const rotulos = {
  aplicar: "Aplicar ajuste",
  ignorar: "Ignorar ajuste",
  confirmar: "Forçar confirmação",
  dispensar: "Dispensar linha",
  encerrar: "Encerrar rodada",
  cancelar: "Cancelar inventário",
  concluir: "Concluir inventário",
} as const;
type Acao = keyof typeof rotulos;
export function ResolverLinhaDialog({
  id,
  acao,
  linhaId,
  rodada,
  opcoes,
  texto,
}: {
  id: string;
  acao: Acao;
  linhaId?: string;
  rodada?: number;
  opcoes?: { id: string; nome: string }[];
  texto?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();
  const pedeJustificativa = [
    "aplicar",
    "ignorar",
    "confirmar",
    "dispensar",
    "cancelar",
  ].includes(acao);
  const titulo = rotulos[acao];
  return (
    <DialogoInventario
      titulo={titulo}
      aberto={aberto}
      mudar={(v) => {
        if (!pendente) {
          setAberto(v);
          setErro("");
        }
      }}
      gatilho={
        <Button
          type="button"
          variant={
            acao === "aplicar" || acao === "encerrar" ? "default" : "outline"
          }
        >
          {titulo}
        </Button>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setErro("");
          iniciar(async () => {
            const r = await gerenciarInventario({
              id,
              acao,
              rodada,
              linhaId: linhaId ?? f.get("linhaId") ?? undefined,
              justificativa: f.get("justificativa") ?? undefined,
            });
            if (!r.ok) {
              setErro(r.erro);
              return;
            }
            setAberto(false);
            toast.success("Inventário atualizado.");
          });
        }}
      >
        {texto && <p className="text-sm text-slate-600">{texto}</p>}
        {opcoes && (
          <label className="block">
            Linha
            <select name="linhaId" required defaultValue="">
              <option value="" disabled>
                Selecione…
              </option>
              {opcoes.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome}
                </option>
              ))}
            </select>
          </label>
        )}
        {pedeJustificativa && (
          <label className="block">
            Justificativa{acao === "aplicar" ? " (opcional)" : ""}
            <textarea
              name="justificativa"
              required={acao !== "aplicar"}
              minLength={
                acao === "confirmar" || acao === "dispensar" ? 10 : undefined
              }
              maxLength={450}
            />
          </label>
        )}
        {erro && (
          <p role="alert" className="text-red-700">
            {erro}
          </p>
        )}
        <Button
          variant={acao === "cancelar" ? "destructive" : "default"}
          disabled={pendente}
        >
          {pendente ? "Salvando…" : "Confirmar"}
        </Button>
      </form>
    </DialogoInventario>
  );
}
