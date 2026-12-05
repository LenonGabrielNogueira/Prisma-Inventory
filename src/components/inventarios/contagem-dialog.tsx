"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { salvarContagem } from "@/app/(app)/inventarios/actions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DialogoInventario } from "./dialogo-inventario";
import type { carregarContagem } from "@/server/services/inventario-contagem";

export type LinhaContagem = Awaited<
  ReturnType<typeof carregarContagem>
>["linhas"][number];
export function CampoQuantidade({
  unidade,
  inicial,
}: {
  unidade?: string;
  inicial?: string | null;
}) {
  return (
    <label className="block font-semibold">
      Quantidade{unidade ? " (" + unidade + ")" : ""}
      <Input
        name="quantidade"
        inputMode={unidade === "UN" ? "numeric" : "decimal"}
        className="mt-1 min-h-14 text-2xl"
        required
        maxLength={40}
        defaultValue={inicial?.replace(".", ",")}
        autoComplete="off"
      />
    </label>
  );
}

export function ContagemDialog({
  id,
  rodada,
  linha,
  fechar,
}: {
  id: string;
  rodada: number;
  linha: LinhaContagem;
  fechar: () => void;
}) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  return (
    <DialogoInventario
      titulo="Registrar contagem"
      aberto
      mudar={(aberto) => {
        if (!aberto && !pendente) fechar();
      }}
    >
      <p className="mb-3 break-words text-sm">
        {linha.item.nome} · {linha.posicao?.codigo ?? "Sem posição"}
      </p>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const quantidade = new FormData(e.currentTarget).get("quantidade");
          setErro("");
          iniciar(async () => {
            const r = await salvarContagem({
              id,
              linhaId: linha.id,
              rodada,
              quantidade,
            });
            if (!r.ok) {
              setErro(r.erro);
              return;
            }
            toast.success(r.data);
            fechar();
          });
        }}
      >
        <CampoQuantidade
          unidade={linha.item.unidadeMedida}
          inicial={linha.quantidadeMinha}
        />
        {erro && (
          <p role="alert" className="text-red-700">
            {erro}
          </p>
        )}
        <Button type="submit" disabled={pendente}>
          {pendente ? "Registrando…" : "Registrar contagem"}
        </Button>
      </form>
    </DialogoInventario>
  );
}
