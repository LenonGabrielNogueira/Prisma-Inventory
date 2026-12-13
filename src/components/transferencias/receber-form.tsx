"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { receber } from "@/app/(app)/transferencias/actions";
import {
  SeletorPosicao,
  type OpcaoPosicao,
} from "@/components/movimentacoes/seletor-posicao";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmacaoTransferencia } from "./confirmacao-transferencia";
import { useLocale } from "next-intl";
import { lerNumeroEstrito, formatarNumero } from "@/lib/i18n/numero";
import { casasUnidade } from "@/lib/i18n/unidades-medida";
import { CampoNumero } from "@/components/comum/campo-numero";

type Linha = {
  id: string;
  nome: string;
  codigo: string;
  medida: string;
  enviada: string;
};
export function ReceberForm({
  id,
  linhas,
  unidadeId,
  posicoes,
  locale: localeProp,
}: {
  id: string;
  linhas: Linha[];
  unidadeId: string;
  posicoes: OpcaoPosicao[];
  locale?: string;
}) {
  const router = useRouter();
  const idioma = useLocale();
  const locale = localeProp ?? idioma;
  const [itens, setItens] = useState(() =>
    linhas.map((l) => ({
      id: l.id,
      quantidadeRecebida: formatarNumero(l.enviada, locale),
      posicaoDestinoId: null as string | null,
    })),
  );
  const [aberta, setAberta] = useState(false);
  const [pendente, iniciar] = useTransition();
  const divergencia = itens.some(
    (l, i) =>
      Number(lerNumeroEstrito(l.quantidadeRecebida, locale, casasUnidade(linhas[i].medida)) ?? NaN) !==
      Number(linhas[i].enviada),
  );
  function editar(id: string, dados: Partial<(typeof itens)[number]>) {
    setItens((atual) =>
      atual.map((l) => (l.id === id ? { ...l, ...dados } : l)),
    );
  }
  function confirmar() {
    iniciar(async () => {
      try {
        const normalizados = itens.map((l,i)=>({...l,quantidadeRecebida:lerNumeroEstrito(l.quantidadeRecebida,locale,casasUnidade(linhas[i].medida)) ?? l.quantidadeRecebida}));
        if(normalizados.some((l,i)=>lerNumeroEstrito(l.quantidadeRecebida,locale,casasUnidade(linhas[i].medida))===null)){toast.error("Informe quantidades no formato regional correto.");return;}
        const r = await receber({ id, itens:normalizados });
        if (!r.ok) {
          toast.error(r.erro);
          return;
        }
        toast.success("Recebimento registrado.");
        router.push(`/transferencias/${id}`);
      } catch {
        toast.error("Não foi possível receber a transferência.");
      }
    });
  }
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setAberta(true);
      }}
    >
      {linhas.map((l, i) => (
        <fieldset
          key={l.id}
          className="space-y-3 rounded-xl border bg-card p-4"
        >
          <legend className="px-2 font-semibold">
            {l.nome} · {l.codigo}
          </legend>
          <p>
            Quantidade enviada · {l.enviada.replace(".", ",")} {l.medida}
          </p>
          <label className="grid gap-1">
            Quantidade recebida
            <CampoNumero
              name={`recebida-${l.id}`}
              maxCasas={casasUnidade(l.medida)}
              locale={locale}
              className="min-h-11"
              required
              value={itens[i].quantidadeRecebida}
              onChange={(quantidadeRecebida) => editar(l.id, { quantidadeRecebida })}
            />
          </label>
          <SeletorPosicao
            titulo="Posição de destino"
            unidadeId={unidadeId}
            posicoes={posicoes}
            valor={itens[i].posicaoDestinoId}
            selecionar={(posicaoDestinoId) =>
              editar(l.id, { posicaoDestinoId })
            }
          />
        </fieldset>
      ))}
      {divergencia && (
        <p
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900"
        >
          Há diferença entre as quantidades enviadas e recebidas. O saldo
          restante ficará pendente de resolução.
        </p>
      )}
      <Button type="submit" className="min-h-11" disabled={pendente}>
        Revisar recebimento
      </Button>
      <ConfirmacaoTransferencia
        aberta={aberta}
        fechar={() => setAberta(false)}
        titulo={
          divergencia
            ? "Confirmar recebimento com divergência"
            : "Confirmar recebimento"
        }
        descricao={
          divergencia
            ? "A diferença deverá ser resolvida como perda ou devolução."
            : "O estoque recebido será lançado nesta unidade."
        }
        confirmar={confirmar}
        rotulo="Registrar recebimento"
        pendente={pendente}
      />
    </form>
  );
}
