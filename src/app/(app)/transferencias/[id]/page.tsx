import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CompartilharBotao } from "@/components/exportar/compartilhar-botao";
import { CancelarTransferenciaDialog } from "@/components/transferencias/cancelar-transferencia-dialog";
import { ResolverDivergenciaDialog } from "@/components/transferencias/resolver-divergencia-dialog";
import { TrocarUnidade } from "@/components/transferencias/trocar-unidade";
import { nomesMovimentacao } from "@/lib/movimentacao-regras";
import { formatarDataProgramacao } from "@/lib/recorrencia";
import { quantidadeEmTransito } from "@/lib/transferencia-regras";
import { nomesStatusTransferencia } from "@/lib/validacao/transferencia";
import { getContexto } from "@/server/contexto";
import { carregarOu404 } from "@/server/tela-localizacao";
import { getUnidadeAtual } from "@/server/unidade-atual";
import { obterTransferencia } from "@/server/services/transferencias";

const quantidade = (q: { toFixed(): string } | null) =>
  q?.toFixed().replace(".", ",") ?? "—";

export default async function DetalheTransferencia({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [c, { id }] = await Promise.all([getContexto(), params]);
  const [t, u] = await Promise.all([
    carregarOu404(() => obterTransferencia(c, id)),
    getUnidadeAtual(c),
  ]);
  const podeGerir = c.papel !== "ESTOQUISTA";
  const envolvida =
    u?.unidadeId === t.unidadeOrigemId || u?.unidadeId === t.unidadeDestinoId;
  const caminho = `/transferencias/${id}`;
  const romaneio = `/api/pdf/transferencia/${id}/romaneio`;
  return (
    <div className="space-y-4">
      <Link
        href="/transferencias"
        className="inline-flex min-h-11 items-center text-emerald-800 underline"
      >
        ← Transferências
      </Link>
      <div className="titulo">
        <div>
          <h1>{t.codigo}</h1>
          <p className="subtitulo">
            {t.unidadeOrigem.nome} → {t.unidadeDestino.nome}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="min-h-11">
            <a href={romaneio} target="_blank" rel="noreferrer">
              Romaneio PDF
            </a>
          </Button>
          <CompartilharBotao url={romaneio} arquivo={t.codigo + ".pdf"} />
        </div>
      </div>
      <section className="space-y-2 rounded-xl border bg-card p-4">
        <p className="font-semibold">{nomesStatusTransferencia[t.status]}</p>
        <p>Enviada em {formatarDataProgramacao(t.enviadoEm,false,c.fusoHorario,c.formatoRegional ?? c.idioma)}</p>
        {t.recebidoEm && (
          <p>Recebida em {formatarDataProgramacao(t.recebidoEm,false,c.fusoHorario,c.formatoRegional ?? c.idioma)}</p>
        )}
        {t.canceladoEm && (
          <p>
            Cancelada em {formatarDataProgramacao(t.canceladoEm,false,c.fusoHorario,c.formatoRegional ?? c.idioma)} ·{" "}
            {t.justificativaCancelamento}
          </p>
        )}
        {t.referencia && <p>Referência · {t.referencia}</p>}
        {t.observacao && (
          <p className="whitespace-pre-wrap break-words">{t.observacao}</p>
        )}
      </section>
      <div className="flex flex-wrap gap-2">
        {t.status === "EM_TRANSITO" &&
          (u?.unidadeId === t.unidadeDestinoId ? (
            <Button asChild className="min-h-11">
              <Link href={caminho + "/receber"}>Receber transferência</Link>
            </Button>
          ) : (
            <TrocarUnidade
              unidade={t.unidadeDestino}
              href={caminho + "/receber"}
            />
          ))}
        {podeGerir && t.status === "EM_TRANSITO" && envolvida && (
          <CancelarTransferenciaDialog id={id} />
        )}
        {podeGerir &&
          t.status === "COM_DIVERGENCIA" &&
          (envolvida ? (
            <ResolverDivergenciaDialog
              id={id}
              linhas={t.itens.flatMap((l) => {
                const pendente = quantidadeEmTransito(t.status, l);
                return pendente.gt(0)
                  ? [
                      {
                        id: l.id,
                        descricao: `${l.item.nome} · ${l.posicaoOrigem?.codigo ?? "Sem posição"} · ${quantidade(pendente)} ${l.item.unidadeMedida}`,
                      },
                    ]
                  : [];
              })}
            />
          ) : (
            <TrocarUnidade unidade={t.unidadeOrigem} href={caminho} />
          ))}
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Itens</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {t.itens.map((l) => (
            <li key={l.id} className="space-y-1 rounded-xl border bg-card p-4">
              <h3 className="font-semibold">
                {l.item.nome} · {l.item.codigoInterno}
              </h3>
              <p>
                Enviada · {quantidade(l.quantidadeEnviada)}{" "}
                {l.item.unidadeMedida} ·{" "}
                {l.posicaoOrigem?.codigo ?? "Sem posição"}
              </p>
              {l.quantidadeRecebida && (
                <p>
                  Recebida · {quantidade(l.quantidadeRecebida)} ·{" "}
                  {l.posicaoDestino?.codigo ?? "Sem posição"}
                </p>
              )}
              {l.quantidadePerdida.gt(0) && (
                <p>Perdida · {quantidade(l.quantidadePerdida)}</p>
              )}
              {l.quantidadeDevolvida.gt(0) && (
                <p>Devolvida · {quantidade(l.quantidadeDevolvida)}</p>
              )}
              {quantidadeEmTransito(t.status, l).gt(0) && (
                <p>
                  Em trânsito · {quantidade(quantidadeEmTransito(t.status, l))}
                </p>
              )}
              {l.justificativaDivergencia && (
                <p className="whitespace-pre-wrap break-words">
                  {l.justificativaDivergencia}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Movimentações geradas</h2>
        <ul className="divide-y rounded-xl border bg-card px-4">
          {t.movimentacoes.map((m) => {
            const unidade =
              m.unidadeId === t.unidadeOrigemId
                ? t.unidadeOrigem
                : t.unidadeDestino;
            const resumo = `${nomesMovimentacao[m.tipo]} · ${m.item.nome} · ${quantidade(m.quantidade)} · ${unidade.nome}`;
            return (
              <li
                key={m.id}
                className="flex min-h-11 items-center py-2 text-sm"
              >
                {u?.unidadeId === m.unidadeId ? (
                  <Link className="underline" href={`/movimentacoes/${m.id}`}>
                    {resumo}
                  </Link>
                ) : (
                  resumo
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
