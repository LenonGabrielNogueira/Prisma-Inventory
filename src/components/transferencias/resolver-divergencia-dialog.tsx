"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { resolver } from "@/app/(app)/transferencias/actions";
import { Button } from "@/components/ui/button";
import { ConfirmacaoTransferencia } from "./confirmacao-transferencia";

type Decisao = {
  id: string;
  tipo: "" | "PERDA" | "DEVOLUCAO";
  justificativa: string;
};
export function ResolverDivergenciaDialog({
  id,
  linhas,
}: {
  id: string;
  linhas: { id: string; descricao: string }[];
}) {
  const [aberta, setAberta] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [itens, setItens] = useState<Decisao[]>(() =>
    linhas.map((linha) => ({ id: linha.id, tipo: "", justificativa: "" })),
  );
  const router = useRouter();
  function atualizar(id: string, dados: Partial<Decisao>) {
    setItens((atual) =>
      atual.map((l) => (l.id === id ? { ...l, ...dados } : l)),
    );
  }
  return (
    <>
      <Button
        className="min-h-11"
        type="button"
        onClick={() => setAberta(true)}
      >
        Resolver divergência
      </Button>
      <ConfirmacaoTransferencia
        aberta={aberta}
        fechar={() => setAberta(false)}
        titulo="Resolver divergência"
        descricao="Indique se cada diferença foi perdida ou devolvida à unidade de origem."
        rotulo="Confirmar resolução"
        pendente={pendente}
        confirmar={() =>
          iniciar(async () => {
            try {
              const r = await resolver({ id, itens });
              if (!r.ok) {
                toast.error(r.erro);
                return;
              }
              setAberta(false);
              toast.success("Divergência resolvida.");
              router.refresh();
            } catch {
              toast.error("Não foi possível resolver a divergência.");
            }
          })
        }
      >
        {linhas.map((linha, i) => (
          <fieldset key={linha.id} className="space-y-2 rounded border p-3">
            <legend className="px-1 font-semibold">{linha.descricao}</legend>
            <label className="grid gap-1">
              Resolução
              <select
                className="min-h-11 rounded-md border bg-background px-3"
                value={itens[i].tipo}
                onChange={(e) =>
                  atualizar(linha.id, {
                    tipo: e.target.value as Decisao["tipo"],
                  })
                }
              >
                <option value="">Selecione</option>
                <option value="PERDA">Perda</option>
                <option value="DEVOLUCAO">Devolução à origem</option>
              </select>
            </label>
            {itens[i].tipo && (
              <label className="grid gap-1">
                {itens[i].tipo === "PERDA"
                  ? "Justificativa da perda (mínimo de 10 caracteres)"
                  : "Justificativa (opcional)"}
                <textarea
                  className="min-h-20 rounded-md border bg-background p-2"
                  maxLength={1000}
                  value={itens[i].justificativa}
                  onChange={(e) =>
                    atualizar(linha.id, { justificativa: e.target.value })
                  }
                />
              </label>
            )}
          </fieldset>
        ))}
      </ConfirmacaoTransferencia>
    </>
  );
}
