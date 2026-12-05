"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import * as D from "@/components/ui/dialog";

export function ConfirmacaoTransferencia({
  aberta,
  fechar,
  titulo,
  descricao,
  children,
  confirmar,
  rotulo,
  pendente,
}: {
  aberta: boolean;
  fechar: () => void;
  titulo: string;
  descricao: string;
  children?: ReactNode;
  confirmar: () => void;
  rotulo: string;
  pendente: boolean;
}) {
  return (
    <D.Dialog
      open={aberta}
      onOpenChange={(aberta) => {
        if (!aberta && !pendente) fechar();
      }}
    >
      <D.DialogPortal>
        <D.DialogOverlay className="fixed inset-0 z-50 bg-slate-950/50" />
        <D.DialogContent className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-y-auto rounded-xl bg-card p-5 shadow-xl">
          <D.DialogTitle className="text-lg font-bold">{titulo}</D.DialogTitle>
          <D.DialogDescription className="text-sm text-slate-600">
            {descricao}
          </D.DialogDescription>
          {children}
          <div className="flex flex-wrap justify-end gap-2">
            <D.DialogCancel asChild>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={pendente}
              >
                Voltar
              </Button>
            </D.DialogCancel>
            <Button
              type="button"
              className="min-h-11"
              onClick={confirmar}
              disabled={pendente}
            >
              {pendente ? "Processando…" : rotulo}
            </Button>
          </div>
        </D.DialogContent>
      </D.DialogPortal>
    </D.Dialog>
  );
}
