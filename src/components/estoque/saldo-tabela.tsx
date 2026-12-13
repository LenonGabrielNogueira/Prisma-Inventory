import Link from "next/link";
import { EstadoVazio } from "@/components/comum/estado-vazio";
import { SaldoPorPosicao } from "./saldo-por-posicao";
import type { listarEstoque } from "@/server/services/saldos";
import { formatarNumero } from "@/lib/i18n/numero";
import { casasUnidade } from "@/lib/i18n/unidades-medida";

export function SaldoTabela({
  itens,
  locale="pt-BR",
}: {
  itens: Awaited<ReturnType<typeof listarEstoque>>;
  locale?: string;
}) {
  if (!itens.length)
    return <EstadoVazio texto="Nenhum item encontrado com esses filtros." />;
  return (
    <div className="grid gap-2">
      {itens.map((item) => (
        <details key={item.id} className="rounded-lg border bg-card">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-4 p-3">
            <span>
              <strong>{item.nome}</strong>{" "}
              <span className="text-sm text-slate-600">
                #{item.codigoInterno}
              </span>
            </span>
            <span className="shrink-0 tabular-nums">
              {formatarNumero(item.total.toString(),locale,casasUnidade(item.unidadeMedida))} {item.unidadeMedida}{" "}
              <span aria-hidden>▾</span>
            </span>
          </summary>
          <div className="border-t p-2">
            <SaldoPorPosicao item={item} locale={locale} />
            <Link
              href={`/itens/${item.id}?aba=estoque`}
              className="inline-flex min-h-11 items-center px-3 text-emerald-800 underline"
            >
              Abrir estoque do item
            </Link>
          </div>
        </details>
      ))}
    </div>
  );
}
