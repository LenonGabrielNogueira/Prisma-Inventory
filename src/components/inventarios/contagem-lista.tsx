"use client";

import { useEffect, useMemo, useState } from "react";
import { lerQrContagem } from "@/app/(app)/inventarios/actions";
import { LeitorCamera } from "@/components/escanear/leitor-camera";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { interceptarEnter } from "@/lib/teclado";
import { ContagemDialog, type LinhaContagem } from "./contagem-dialog";
import { ItemExtraDialog } from "./item-extra-dialog";
import { ProgressoInventario } from "./progresso-inventario";
import type { OpcaoPosicao } from "@/components/movimentacoes/seletor-posicao";

const agrupar = (l: LinhaContagem) => l.posicaoId ?? "sem-posicao";
const idGrupo = (id: string) => "contagem-" + id;

export function ContagemLista({
  id,
  rodada,
  linhas,
  unidadeId,
  posicoes,
  exigePosicao,
  locale,
}: {
  id: string;
  rodada: number;
  linhas: LinhaContagem[];
  unidadeId: string;
  posicoes: OpcaoPosicao[];
  exigePosicao: boolean;
  locale?: string;
}) {
  const [busca, setBusca] = useState("");
  const [leitor, setLeitor] = useState<"posicao" | "item" | null>(null);
  const [destino, setDestino] = useState<{ id: string } | null>(null);
  const [linhaId, setLinha] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const linha = linhas.find((l) => l.id === linhaId);
  const grupos = useMemo(() => {
    const map = new Map<string, LinhaContagem[]>();
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    for (const l of linhas) {
      if (
        termo &&
        ![
          l.item.nome,
          l.item.codigoInterno,
          l.posicao?.codigo ?? "Sem posição",
          ...l.item.codigosBarras.map((b) => b.codigo),
        ].some((s) => s.toLocaleLowerCase("pt-BR").includes(termo))
      )
        continue;
      const chave = agrupar(l);
      if (!map.has(chave)) map.set(chave, []);
      map.get(chave)!.push(l);
    }
    return map;
  }, [busca, linhas]);
  useEffect(() => {
    if (destino)
      document
        .getElementById(idGrupo(destino.id))
        ?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [destino]);
  const fechar = () => {
    setLinha(null);
    if (linhaId)
      requestAnimationFrame(() =>
        document.getElementById("linha-" + linhaId)?.focus(),
      );
  };
  return (
    <div className="space-y-5">
      <ProgressoInventario
        feitas={linhas.filter((l) => l.status === "CONTADA").length}
        total={linhas.length}
        rotulo="Contadas nesta rodada"
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => setLeitor(leitor === "posicao" ? null : "posicao")}
        >
          Ler QR da posição
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => setLeitor(leitor === "item" ? null : "item")}
        >
          Ler código de barras
        </Button>
        <ItemExtraDialog
          id={id}
          rodada={rodada}
          unidadeId={unidadeId}
          posicoes={posicoes}
          exigePosicao={exigePosicao}
          locale={locale}
          aoAbrir={() => setLeitor(null)}
        />
      </div>
      {leitor && (
        <LeitorCamera
          key={leitor}
          aoLer={async (l, signal) => {
            setAviso("");
            if (leitor === "posicao") {
              if (l.tipo !== "QR")
                throw new Error("Leia um QR Code de posição.");
              const r = await lerQrContagem({ id, token: l.destino.slice(3) });
              if (!r.ok) throw new Error(r.erro);
              const posicao = r.data;
              if (!linhas.some((linha) => linha.posicaoId === posicao))
                throw new Error("Esta posição não tem linhas nesta rodada.");
              if (signal.aborted) return;
              setBusca("");
              setDestino({ id: posicao });
              setLeitor(null);
            } else {
              if (l.tipo !== "ITEM")
                throw new Error("Leia um código de barras de item.");
              const porBarras = linhas.filter((linha) =>
                linha.item.codigosBarras.some((b) => b.codigo === l.codigo),
              );
              const encontradas = porBarras.length
                ? porBarras
                : linhas.filter(
                    (linha) => linha.item.codigoInterno === l.codigo,
                  );
              if (!encontradas.length)
                throw new Error(
                  "Item fora da lista desta rodada. Use o lançamento de item encontrado.",
                );
              const naPosicao = encontradas.filter(
                (linha) => agrupar(linha) === destino?.id,
              );
              const escolhida =
                encontradas.length === 1 ? encontradas[0] : naPosicao[0];
              if (escolhida) setLinha(escolhida.id);
              else {
                setBusca(l.codigo);
                setAviso(
                  "O item aparece em mais de uma posição. Selecione a linha da posição que está contando.",
                );
              }
              setLeitor(null);
            }
          }}
        />
      )}
      <label className="block font-medium">
        Buscar na rodada
        <Input
          value={busca}
          onKeyDown={interceptarEnter}
          onChange={(e) => {
            setBusca(e.target.value);
            setAviso("");
          }}
          placeholder="Item, código ou posição"
        />
      </label>
      {aviso && <p role="status">{aviso}</p>}
      {!grupos.size && (
        <p className="subtitulo">
          {linhas.length
            ? "Nenhuma linha corresponde à busca."
            : "Nenhuma linha para contar nesta rodada."}
        </p>
      )}
      {[...grupos].map(([chave, grupo]) => (
        <section
          key={chave}
          id={idGrupo(chave)}
          className="scroll-mt-20 space-y-2 rounded-xl border bg-white p-4"
        >
          <h2 className="font-bold">
            {grupo[0].posicao?.codigo ?? "Sem posição"}
          </h2>
          <ul className="space-y-2">
            {grupo.map((l) => (
              <li key={l.id}>
                <Button
                  type="button"
                  variant="outline"
                  id={"linha-" + l.id}
                  className="h-auto w-full justify-between whitespace-normal text-left"
                  onClick={() => {
                    setLeitor(null);
                    setLinha(l.id);
                  }}
                >
                  <span>
                    {l.item.nome} · {l.item.codigoInterno} ·{" "}
                    {l.item.unidadeMedida}
                  </span>
                  <span className="shrink-0 text-sm">
                    {l.status === "CONTADA" ? "Contada" : "Contar"}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {linha && (
        <ContagemDialog
          key={linha.id + ":" + rodada}
          id={id}
          rodada={rodada}
          linha={linha}
          fechar={fechar}
          locale={locale}
        />
      )}
    </div>
  );
}
