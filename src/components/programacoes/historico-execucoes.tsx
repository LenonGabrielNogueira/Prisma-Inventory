import Link from "next/link";
import type { obterProgramacao } from "@/server/services/programacoes";
import { formatarDataProgramacao } from "@/lib/recorrencia";

const status = { CRIADO: "Criado", PULADO: "Pulado", FALHOU: "Falhou" };

export function HistoricoExecucoes({
  execucoes,
  fuso="UTC",
  locale="pt-BR",
}: {
  execucoes: Awaited<ReturnType<typeof obterProgramacao>>["execucoes"];
  fuso?: string;
  locale?: string;
}) {
  if (!execucoes.length) return <p>Nenhuma execução registrada.</p>;
  return (
    <ul className="divide-y rounded-lg border bg-white">
      {execucoes.map((e) => (
        <li key={e.id} className="p-4">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <strong>{status[e.status]}</strong>
            <time dateTime={e.executadaEm.toISOString()}>
              {formatarDataProgramacao(e.executadaEm,false,fuso,locale)}
            </time>
          </div>
          <p className="text-sm text-slate-600">
            Prevista para {formatarDataProgramacao(e.previstaPara,false,fuso,locale)}
          </p>
          {e.mensagem && <p className="mt-2">{e.mensagem}</p>}
          {e.inventario && (
            <Link
              className="inline-flex min-h-11 items-center text-emerald-800"
              href={"/inventarios/" + e.inventario.id}
            >
              {e.inventario.codigo}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
