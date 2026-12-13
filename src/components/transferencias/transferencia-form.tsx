"use client";

import { gerarUuid } from "@/lib/uuid";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { enviar } from "@/app/(app)/transferencias/actions";
import { consultarSaldo } from "@/app/(app)/movimentacoes/actions";
import { SeletorItem } from "@/components/movimentacoes/seletor-item";
import {
  SeletorPosicao,
  type OpcaoPosicao,
} from "@/components/movimentacoes/seletor-posicao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmacaoTransferencia } from "./confirmacao-transferencia";
import { useLocale } from "next-intl";
import { lerNumeroEstrito } from "@/lib/i18n/numero";
import { casasUnidade } from "@/lib/i18n/unidades-medida";
import { CampoNumero } from "@/components/comum/campo-numero";

type Item = {
  id: string;
  nome: string;
  codigoInterno: string;
  unidadeMedida: string;
};
type Linha = {
  chave: string;
  item: Item | null;
  posicao: string | null;
  quantidade: string;
};
const novaLinha = (chave: string): Linha => ({
  chave,
  item: null,
  posicao: null,
  quantidade: "",
});

function SaldoOrigem({
  itemId,
  posicaoId,
  unidadeId,
}: {
  itemId: string;
  posicaoId: string | null;
  unidadeId: string;
}) {
  const [texto, setTexto] = useState("Consultando saldo…");
  useEffect(() => {
    let atual = true;
    consultarSaldo({ id: itemId, posicaoId, unidadeId }).then(
      (r) => {
        if (atual)
          setTexto(
            r.ok ? "Saldo disponível · " + r.data.replace(".", ",") : r.erro,
          );
      },
      () => {
        if (atual) setTexto("Não foi possível consultar o saldo.");
      },
    );
    return () => {
      atual = false;
    };
  }, [itemId, posicaoId, unidadeId]);
  return (
    <p className="text-sm" aria-live="polite">
      {texto}
    </p>
  );
}

export function TransferenciaForm({
  origem,
  destinos,
  posicoes,
  locale: localeProp,
}: {
  origem: { id: string; nome: string };
  destinos: { id: string; nome: string }[];
  posicoes: OpcaoPosicao[];
  locale?: string;
}) {
  const router = useRouter();
  const idioma = useLocale();
  const locale = localeProp ?? idioma;
  const [chave, setChave] = useState("");
  const [linhas, setLinhas] = useState<Linha[]>(() => [novaLinha("inicial")]);
  const [destino, setDestino] = useState("");
  const [referencia, setReferencia] = useState("");
  const [observacao, setObservacao] = useState("");
  const [aberta, setAberta] = useState(false);
  const [pendente, iniciar] = useTransition();
  useEffect(() => {
    setChave(gerarUuid());
  }, []);

  function editar(id: string, dados: Partial<Linha>) {
    setLinhas((atual) =>
      atual.map((l) => (l.chave === id ? { ...l, ...dados } : l)),
    );
  }

  function confirmar() {
    iniciar(async () => {
      try {
        const normalizadas = linhas.map(l => l.item ? lerNumeroEstrito(l.quantidade, locale, casasUnidade(l.item.unidadeMedida)) : null);
        if (normalizadas.some(q => q === null)) { toast.error("Informe quantidades no formato regional correto."); return; }
        const r = await enviar({
          chaveIdempotencia: chave,
          unidadeOrigemId: origem.id,
          unidadeDestinoId: destino,
          referencia,
          observacao,
          itens: linhas.map((l) => ({
            itemId: l.item?.id,
            posicaoOrigemId: l.posicao,
            quantidade: normalizadas[linhas.indexOf(l)]!,
          })),
        });
        if (!r.ok) {
          toast.error(r.erro);
          return;
        }
        toast.success("Transferência enviada.");
        router.push(`/transferencias/${r.data}`);
      } catch {
        toast.error("Não foi possível enviar. Tente novamente.");
      }
    });
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (linhas.some((l) => !l.item)) {
          toast.error("Selecione o item de cada linha.");
          return;
        }
        setAberta(true);
      }}
    >
      <div className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2">
        <p className="sm:col-span-2">
          Origem · <strong>{origem.nome}</strong>
        </p>
        <label className="grid gap-1">
          Destino
          <select
            required
            className="min-h-11 rounded-md border bg-background px-3"
            value={destino}
            onChange={(e) => setDestino(e.target.value)}
          >
            <option value="">Selecione a unidade</option>
            {destinos.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          Referência{" "}
          <Input
            className="min-h-11"
            value={referencia}
            maxLength={150}
            onChange={(e) => setReferencia(e.target.value)}
          />
        </label>
        <label className="grid gap-1 sm:col-span-2">
          Observação
          <textarea
            className="min-h-20 rounded-md border bg-background p-2"
            value={observacao}
            maxLength={2000}
            onChange={(e) => setObservacao(e.target.value)}
          />
        </label>
      </div>
      {linhas.map((l, indice) => (
        <fieldset
          key={l.chave}
          className="space-y-3 rounded-xl border bg-card p-4"
        >
          <legend className="px-2 font-semibold">Item {indice + 1}</legend>
          <SeletorItem
            item={l.item}
            selecionar={(item) => editar(l.chave, { item })}
          />
          <SeletorPosicao
            titulo="Posição de origem"
            unidadeId={origem.id}
            posicoes={posicoes}
            valor={l.posicao}
            selecionar={(posicao) => editar(l.chave, { posicao })}
          />
          {l.item && (
            <SaldoOrigem
              key={`${l.item.id}:${l.posicao}`}
              itemId={l.item.id}
              unidadeId={origem.id}
              posicaoId={l.posicao}
            />
          )}
          <label className="grid gap-1">
            Quantidade {l.item && `(${l.item.unidadeMedida})`}
            <CampoNumero
              required
              name={`quantidade-${l.chave}`}
              maxCasas={casasUnidade(l.item?.unidadeMedida ?? "UN")}
              locale={locale}
              className="min-h-11"
              value={l.quantidade}
              onChange={(quantidade) => editar(l.chave, { quantidade })}
            />
          </label>
          {linhas.length > 1 && (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() =>
                setLinhas(linhas.filter((x) => x.chave !== l.chave))
              }
            >
              Remover item
            </Button>
          )}
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={!chave || linhas.length >= 200}
          onClick={() => setLinhas([...linhas, novaLinha(gerarUuid())])}
        >
          Adicionar item
        </Button>
        <Button
          type="submit"
          className="min-h-11"
          disabled={!chave || pendente}
        >
          Revisar envio
        </Button>
      </div>
      <ConfirmacaoTransferencia
        aberta={aberta}
        fechar={() => setAberta(false)}
        titulo="Confirmar envio"
        descricao={`${origem.nome} → ${destinos.find((u) => u.id === destino)?.nome ?? ""}. O estoque sairá da origem ao confirmar.`}
        confirmar={confirmar}
        rotulo="Enviar transferência"
        pendente={pendente}
      >
        <ul className="space-y-1 text-sm">
          {linhas.map((l) => (
            <li key={l.chave}>
              {l.item?.nome} ·{" "}
              {posicoes.find((p) => p.id === l.posicao)?.codigo ??
                "Sem posição"}{" "}
              · {l.quantidade} {l.item?.unidadeMedida}
            </li>
          ))}
        </ul>
      </ConfirmacaoTransferencia>
    </form>
  );
}
