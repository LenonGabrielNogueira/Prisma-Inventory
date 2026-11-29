"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { aprovarEmLote } from "@/app/(app)/inventarios/actions";
import { Button } from "@/components/ui/button";
import { DialogoInventario } from "./dialogo-inventario";

export function AprovarLoteDialog({
  id,
  quantidade,
}: {
  id: string;
  quantidade: number;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [resumo, setResumo] = useState("");
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();
  return (
    <div>
      <DialogoInventario
        titulo="Aprovar todos os ajustes"
        aberto={aberto}
        mudar={(v) => {
          if (!pendente) {
            setAberto(v);
            setErro("");
          }
        }}
        gatilho={<Button disabled={!quantidade}>Aprovar todos</Button>}
      >
        <p className="mb-4">
          Confirma a aplicação dos {quantidade} ajustes pendentes? Cada linha
          será processada separadamente.
        </p>
        {erro && (
          <p className="mb-3 text-red-700" role="alert">
            {erro}
          </p>
        )}
        <Button
          disabled={pendente}
          onClick={() =>
            iniciar(async () => {
              setErro("");
              setResumo("");
              let sucessos = 0;
              let falhas = 0;
              let apos: string | undefined;
              try {
                do {
                  const r = await aprovarEmLote({ id, apos });
                  if (!r.ok) {
                    setErro(r.erro);
                    return;
                  }
                  sucessos += r.data.sucessos;
                  falhas += r.data.falhas.length;
                  setResumo(
                    `${sucessos} ajuste(s) aplicado(s). ${falhas} falha(s).`,
                  );
                  apos = r.data.proximo ?? undefined;
                } while (apos);
                setAberto(false);
              } catch {
                setErro(
                  "Não foi possível terminar o lote. Tente novamente para processar os ajustes pendentes.",
                );
              } finally {
                router.refresh();
              }
            })
          }
        >
          {pendente ? "Aplicando…" : "Confirmar lote"}
        </Button>
      </DialogoInventario>
      {resumo && (
        <p className="mt-2 text-sm" role="status">
          {resumo}
        </p>
      )}
    </div>
  );
}
