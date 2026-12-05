"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { definirUnidadeAtual } from "@/app/(app)/unidades/actions";
import { Button } from "@/components/ui/button";

export function TrocarUnidade({
  unidade,
  href,
}: {
  unidade: { id: string; nome: string };
  href: string;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      disabled={pendente}
      onClick={() =>
        iniciar(async () => {
          try {
            const r = await definirUnidadeAtual(unidade.id);
            if (!r.ok) {
              toast.error(r.erro);
              return;
            }
            router.push(href);
            router.refresh();
          } catch {
            toast.error("Não foi possível trocar de unidade.");
          }
        })
      }
    >
      {pendente ? "Trocando unidade…" : `Troque para a unidade ${unidade.nome}`}
    </Button>
  );
}
