import Link from "next/link";
import { EstadoVazio } from "@/components/comum/estado-vazio";
import { formatarDataProgramacao } from "@/lib/recorrencia";
import { nomesStatusTransferencia } from "@/lib/validacao/transferencia";
import type { listarTransferencias } from "@/server/services/transferencias";

export function TransferenciaTabela({
  transferencias,
  fuso="UTC",
  locale="pt-BR",
}: Pick<Awaited<ReturnType<typeof listarTransferencias>>, "transferencias"> & {fuso?:string;locale?:string}) {
  if (!transferencias.length)
    return <EstadoVazio texto="Nenhuma transferência encontrada." />;
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted">
          <tr>
            {[
              "Código",
              "Origem",
              "Destino",
              "Status",
              "Enviada em",
              "Itens",
            ].map((coluna) => (
              <th key={coluna} scope="col" className="p-3">
                {coluna}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {transferencias.map((t) => (
            <tr key={t.id} className="border-t">
              <td className="px-3">
                <Link
                  href={`/transferencias/${t.id}`}
                  className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline"
                >
                  {t.codigo}
                </Link>
              </td>
              <td className="p-3">{t.unidadeOrigem.nome}</td>
              <td className="p-3">{t.unidadeDestino.nome}</td>
              <td className="p-3">{nomesStatusTransferencia[t.status]}</td>
              <td className="p-3">{formatarDataProgramacao(t.enviadoEm,false,fuso,locale)}</td>
              <td className="p-3">{t._count.itens}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
