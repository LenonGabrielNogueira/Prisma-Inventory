"use client";

import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function DialogoInventario({
  titulo,
  aberto,
  mudar,
  gatilho,
  children,
}: {
  titulo: string;
  aberto: boolean;
  mudar: (aberto: boolean) => void;
  gatilho?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={aberto} onOpenChange={mudar}>
      {gatilho && <Dialog.Trigger asChild>{gatilho}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-3 top-1/2 z-50 mx-auto max-h-[calc(100dvh-2rem)] max-w-lg -translate-y-1/2 overflow-y-auto overscroll-contain rounded-xl bg-white p-4 shadow-xl sm:p-6"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <Dialog.Title className="text-lg font-bold">{titulo}</Dialog.Title>
            <Dialog.Close asChild>
              <Button type="button" variant="outline">
                Fechar
              </Button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
