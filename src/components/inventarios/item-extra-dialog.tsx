"use client";

import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  lerQrContagem,
  procurarItemCego,
  salvarItemExtra,
} from "@/app/(app)/inventarios/actions";
import { SeletorItem } from "@/components/movimentacoes/seletor-item";
import {
  SeletorPosicao,
  type OpcaoPosicao,
} from "@/components/movimentacoes/seletor-posicao";
import { Button } from "@/components/ui/button";
import type { ItemContagem } from "@/server/services/inventario-contagem";
import { CampoQuantidade } from "./contagem-dialog";
import { DialogoInventario } from "./dialogo-inventario";

export function ItemExtraDialog({
  id,
  rodada,
  unidadeId,
  posicoes,
  exigePosicao,
  aoAbrir,
  locale,
}: {
  id: string;
  rodada: number;
  unidadeId: string;
  posicoes: OpcaoPosicao[];
  exigePosicao: boolean;
  aoAbrir: () => void;
  locale?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [item, setItem] = useState<ItemContagem | null>(null);
  const [posicaoId, setPosicao] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();
  const consultar = useCallback(
    async (termo: string, exato: boolean) => {
      const r = await procurarItemCego({ id, termo, exato });
      if (!r.ok) throw new Error(r.erro);
      return r.data;
    },
    [id],
  );
  function mudar(v: boolean) {
    setAberto(v);
    if (v) aoAbrir();
    else {
      setItem(null);
      setPosicao(null);
      setErro("");
    }
  }
  return (
    <DialogoInventario
      titulo="Item encontrado fora da lista"
      aberto={aberto}
      mudar={(v) => {
        if (!pendente) mudar(v);
      }}
      gatilho={
        <Button type="button" variant="outline">
          Item encontrado fora da lista
        </Button>
      }
    >
      <div className="space-y-4">
        <SeletorItem item={item} selecionar={setItem} consultar={consultar} />
        <SeletorPosicao
          titulo="Posição do item"
          valor={posicaoId}
          selecionar={setPosicao}
          posicoes={posicoes}
          unidadeId={unidadeId}
          exigePosicao={exigePosicao}
          consultarQr={(token) => lerQrContagem({ id, token })}
        />
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!item || (exigePosicao && !posicaoId)) return;
            const quantidade = new FormData(e.currentTarget).get("quantidade");
            setErro("");
            iniciar(async () => {
              const r = await salvarItemExtra({
                id,
                itemId: item.id,
                posicaoId,
                quantidade,
                rodada,
              });
              if (!r.ok) {
                setErro(r.erro);
                return;
              }
              toast.success(r.data);
              mudar(false);
            });
          }}
        >
          <CampoQuantidade unidade={item?.unidadeMedida} locale={locale} />
          {erro && (
            <p role="alert" className="text-red-700">
              {erro}
            </p>
          )}
          <Button
            type="submit"
            disabled={pendente || !item || (exigePosicao && !posicaoId)}
          >
            {pendente ? "Registrando…" : "Registrar contagem"}
          </Button>
        </form>
      </div>
    </DialogoInventario>
  );
}
