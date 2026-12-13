import Link from "next/link";
import type { RevisaoInventario } from "@/server/services/inventario-relatorio";
import {
  dinheiroInventario,
  nomesAjuste,
  quantidadeInventario,
} from "@/lib/inventario-rotulos";
import { ResolverLinhaDialog } from "./resolver-linha-dialog";

export function MetricasInventario({
  metricas: m,
  locale="pt-BR",
  moeda="BRL",
}: {
  metricas: RevisaoInventario["metricas"];
  locale?: string;
  moeda?: string;
}) {
  const indicadores = [
    ["Total de linhas", m.total],
    [
      "Acurácia",
      m.acuracia.toLocaleString(locale, { maximumFractionDigits: 1 }) + "%",
    ],
    ["Linhas com divergência", m.comDivergencia],
    ["Rodadas", m.rodadas],
    [
      "Divergências positivas",
      `${quantidadeInventario(m.positivas, locale)} · ${dinheiroInventario(m.valorPositivo, locale, moeda)}`,
    ],
    [
      "Divergências negativas",
      `${quantidadeInventario(m.negativas, locale)} · ${dinheiroInventario(m.valorNegativo, locale, moeda)}`,
    ],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {indicadores.map(([label, valor]) => (
        <div key={label} className="rounded-xl border bg-white p-4">
          <dt className="text-sm text-slate-600">{label}</dt>
          <dd className="font-semibold">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

const colunas = [
  "Item e posição",
  "Esperado",
  "Contado",
  "Divergência",
  "Valor",
  "Ajuste",
];
export function RevisaoTabela({ revisao }: { revisao: RevisaoInventario }) {
  return (
    <table className="block w-full table-fixed text-sm xl:table">
      <thead className="sr-only xl:not-sr-only xl:table-header-group">
        <tr>
          {colunas.map((c, i) => (
            <th
              scope="col"
              key={c}
              className={`p-2 text-left ${i === 0 ? "w-[32%]" : i === 5 ? "w-[25%]" : ""}`}
            >
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="block space-y-3 xl:table-row-group">
        {revisao.linhas.map((l) => (
          <tr
            key={l.id}
            className="grid grid-cols-2 gap-2 rounded-lg border bg-white p-3 [overflow-wrap:anywhere] xl:table-row"
          >
            <th scope="row" className="col-span-2 text-left align-top xl:p-2">
              {l.item.nome} · #{l.item.codigoInterno}
              <div className="font-normal text-slate-600">
                {l.posicao?.codigo ?? "Sem posição"} · {l.item.unidadeMedida}
              </div>
              {l.movimentadoDepois && (
                <p className="my-1 font-semibold text-amber-800">
                  Movimentado após a contagem
                </p>
              )}
              {!!l.historico.length && (
                <details className="font-normal">
                  <summary className="flex min-h-11 cursor-pointer items-center text-emerald-800 underline">
                    Histórico de rodadas
                  </summary>
                  <ul className="space-y-2">
                    {l.historico.map((h) => (
                      <li key={h.rodada}>
                        Rodada {h.rodada}: contado{" "}
                        {quantidadeInventario(h.contado)}, esperado{" "}
                        {quantidadeInventario(h.esperado)} · {h.usuario} ·{" "}
                        {h.data.toLocaleString(revisao.locale, {
                          timeZone: revisao.fusoHorario,
                        })}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </th>
            {[
              quantidadeInventario(l.esperado),
              quantidadeInventario(l.contado),
              quantidadeInventario(l.divergencia),
              dinheiroInventario(l.valor, revisao.locale, revisao.moeda),
            ].map((v, i) => (
              <td key={colunas[i + 1]} className="align-top xl:p-2">
                <span className="block text-xs text-slate-600 xl:hidden">
                  {colunas[i + 1]}
                </span>
                {v}
              </td>
            ))}
            <td className="col-span-2 align-top xl:p-2">
              <span className="font-semibold">
                {l.status === "DISPENSADA"
                  ? "Dispensada"
                  : nomesAjuste[l.ajusteStatus]}
              </span>
              {l.justificativa && (
                <p className="mt-1 text-slate-600">{l.justificativa}</p>
              )}
              {l.erroAjuste && (
                <p className="mt-1 text-red-700">{l.erroAjuste}</p>
              )}
              {l.movimentacaoId && (
                <Link
                  href={`/movimentacoes/${l.movimentacaoId}`}
                  className="flex min-h-11 items-center text-emerald-800 underline"
                >
                  Ver movimentação
                </Link>
              )}
              {revisao.inventario.status === "EM_REVISAO" &&
                l.ajusteStatus === "NAO_AVALIADO" &&
                l.divergencia &&
                l.divergencia !== "0" && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <ResolverLinhaDialog
                      id={revisao.inventario.id}
                      linhaId={l.id}
                      acao="aplicar"
                    />
                    <ResolverLinhaDialog
                      id={revisao.inventario.id}
                      linhaId={l.id}
                      acao="ignorar"
                      texto="Confirma ignorar a divergência desta linha?"
                    />
                  </div>
                )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
