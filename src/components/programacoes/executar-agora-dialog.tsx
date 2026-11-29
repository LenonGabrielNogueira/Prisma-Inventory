"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { gerenciarProgramacao } from "@/app/(app)/programacoes/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const rotulos = {
  executar: "Executar agora",
  pausar: "Pausar",
  ativar: "Ativar",
  deletar: "Deletar",
};
const descricoes = {
  executar:
    "A execução tentará iniciar um inventário com o escopo desta programação.",
  pausar:
    "A execução automática ficará suspensa até você ativar a programação.",
  ativar: "A próxima execução será calculada a partir da data atual.",
  deletar:
    "A programação sairá da lista. O histórico no banco e os inventários gerados serão preservados.",
};
const status = {
  CRIADO: "Inventário criado.",
  PULADO: "Execução pulada.",
  FALHOU: "A execução falhou.",
};

export function ExecutarAgoraDialog({
  id,
  acao,
  disponivel = true,
}: {
  id: string;
  acao: keyof typeof rotulos;
  disponivel?: boolean;
}) {
  const router = useRouter();
  const [aberto, abrir] = useState(false);
  const [ocupado, iniciar] = useTransition();
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState<null | {
    status: keyof typeof status;
    mensagem: string | null;
    inventarioId: string | null;
  }>(null);
  function confirmar() {
    setErro("");
    iniciar(async () => {
      const r = await gerenciarProgramacao(id, acao);
      if (!r.ok) return setErro(r.erro);
      if (acao === "executar") {
        if (!r.data) return setErro("Esta ocorrência já foi processada.");
        setResultado(r.data);
        router.refresh();
        return;
      }
      abrir(false);
      toast.success("Programação atualizada.");
      if (acao === "deletar") router.push("/programacoes");
      router.refresh();
    });
  }

  return (
    <Dialog
      open={aberto}
      onOpenChange={(valor) => {
        if (ocupado) return;
        abrir(valor);
        if (valor) {
          setErro("");
          setResultado(null);
        }
      }}
    >
      {disponivel && (
        <DialogTrigger asChild>
          <Button
            className="min-h-11"
            variant={
              acao === "executar"
                ? "default"
                : acao === "deletar"
                  ? "destructive"
                  : "outline"
            }
          >
            {rotulos[acao]}
          </Button>
        </DialogTrigger>
      )}
      <DialogPortal>
        <DialogOverlay className="fixed inset-0 z-50 bg-black/50" />
        <DialogContent className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border bg-white p-5 shadow-lg">
          <div>
            <DialogTitle className="text-lg font-semibold">
              {rotulos[acao]}
            </DialogTitle>
            <DialogDescription className="mt-2 text-sm text-slate-700">
              {descricoes[acao]}
            </DialogDescription>
          </div>
          {erro && (
            <p role="alert" className="text-red-700">
              {erro}
            </p>
          )}
          {resultado && (
            <div role="status">
              <strong>{status[resultado.status]}</strong>
              {resultado.mensagem && <p>{resultado.mensagem}</p>}
              {resultado.inventarioId && (
                <Link
                  className="inline-flex min-h-11 items-center pl-2 text-emerald-800 underline"
                  href={"/inventarios/" + resultado.inventarioId}
                >
                  Abrir inventário
                </Link>
              )}
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <DialogCancel asChild>
              <Button className="min-h-11" variant="outline" disabled={ocupado}>
                {resultado ? "Fechar" : "Cancelar"}
              </Button>
            </DialogCancel>
            {!resultado && (
              <Button
                className="min-h-11"
                disabled={ocupado}
                onClick={confirmar}
              >
                {ocupado ? "Aguarde…" : "Confirmar"}
              </Button>
            )}
          </div>
        </DialogContent>
      </DialogPortal>
    </Dialog>
  );
}
