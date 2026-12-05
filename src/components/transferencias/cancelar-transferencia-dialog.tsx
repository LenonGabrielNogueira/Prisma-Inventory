"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { cancelar } from "@/app/(app)/transferencias/actions";
import { Button } from "@/components/ui/button";
import { ConfirmacaoTransferencia } from "./confirmacao-transferencia";

export function CancelarTransferenciaDialog({ id }: { id: string }) {
  const router = useRouter();
  const [aberta, setAberta] = useState(false);
  const [justificativa, setJustificativa] = useState("");
  const [pendente, iniciar] = useTransition();
  return (
    <>
      <Button
        className="min-h-11"
        type="button"
        variant="outline"
        onClick={() => setAberta(true)}
      >
        Cancelar transferência
      </Button>
      <ConfirmacaoTransferencia
        aberta={aberta}
        fechar={() => setAberta(false)}
        titulo="Cancelar transferência"
        descricao="As quantidades enviadas voltarão ao estoque da unidade de origem."
        rotulo="Confirmar cancelamento"
        pendente={pendente}
        confirmar={() =>
          iniciar(async () => {
            try {
              const r = await cancelar({ id, justificativa });
              if (!r.ok) {
                toast.error(r.erro);
                return;
              }
              setAberta(false);
              toast.success("Transferência cancelada.");
              router.refresh();
            } catch {
              toast.error("Não foi possível cancelar a transferência.");
            }
          })
        }
      >
        <label className="grid gap-1">
          Justificativa (mínimo de 10 caracteres)
          <textarea
            className="min-h-20 rounded-md border bg-background p-2"
            maxLength={1000}
            value={justificativa}
            onChange={(e) => setJustificativa(e.target.value)}
          />
        </label>
      </ConfirmacaoTransferencia>
    </>
  );
}
