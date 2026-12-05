"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function CompartilharBotao({
  url,
  arquivo,
  compartilhar = true,
  rotulo = "Compartilhar",
}: {
  url: string;
  arquivo: string;
  compartilhar?: boolean;
  rotulo?: string;
}) {
  const [ocupado, setOcupado] = useState(false);
  async function obter() {
    setOcupado(true);
    try {
      const resposta = await fetch(url, { cache: "no-store" });
      if (!resposta.ok) {
        const dados = await resposta.json().catch(() => null);
        toast.error(
          typeof dados?.erro === "string"
            ? dados.erro
            : "Não foi possível obter o arquivo.",
        );
        return;
      }
      const blob = await resposta.blob();
      const file = new File([blob], arquivo, { type: blob.type });
      const dados = { files: [file] };
      if (compartilhar && navigator.canShare?.(dados) && navigator.share) {
        try {
          await navigator.share(dados);
          return;
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") return;
          if (!(e instanceof DOMException && e.name === "NotAllowedError"))
            throw e;
        }
      }
      const link = document.createElement("a");
      const temporario = URL.createObjectURL(file);
      link.href = temporario;
      link.download = arquivo;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(temporario), 1000);
    } catch {
      toast.error("Não foi possível obter ou compartilhar o arquivo.");
    } finally {
      setOcupado(false);
    }
  }
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      disabled={ocupado}
      onClick={obter}
    >
      {ocupado ? "Preparando arquivo…" : rotulo}
    </Button>
  );
}
