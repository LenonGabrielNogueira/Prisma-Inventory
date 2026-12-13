import Link from "next/link";
import { nomesEscopo } from "@/lib/inventario-rotulos";
import { formatarDataProgramacao } from "@/lib/recorrencia";
import { nomesRecorrencia } from "@/lib/validacao/programacao";
import type { listarProgramacoes } from "@/server/services/programacoes";
import { EstadoVazio } from "@/components/comum/estado-vazio";

export function ProgramacaoTabela({
  programacoes,
  fuso="UTC",
  locale="pt-BR",
}: {
  programacoes: Awaited<ReturnType<typeof listarProgramacoes>>;
  fuso?: string;
  locale?: string;
}) {
  if (!programacoes.length)
    return <EstadoVazio texto="Nenhuma programação nesta aba." />;
  return (
    <ul className="divide-y rounded-lg border bg-white">
      {programacoes.map((p) => (
        <li key={p.id} className="px-4 pb-4">
          <Link
            href={"/programacoes/" + p.id}
            className="inline-flex min-h-11 items-center font-semibold text-emerald-800"
          >
            {p.nome}
          </Link>
          <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
            <div>
              <dt className="text-slate-600">Escopo</dt>
              <dd>
                {p.categoria?.nome ?? p.secao?.nome ?? nomesEscopo[p.escopo]}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Recorrência</dt>
              <dd>{nomesRecorrencia[p.recorrencia]}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Próxima execução</dt>
              <dd>
                {formatarDataProgramacao(p.ativa ? p.proximaExecucao : null,false,fuso,locale)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Situação</dt>
              <dd>{p.ativa ? "Ativa" : "Pausada"}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Última execução</dt>
              <dd>{formatarDataProgramacao(p.ultimaExecucaoEm,false,fuso,locale)}</dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}
