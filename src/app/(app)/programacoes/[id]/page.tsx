import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ExecutarAgoraDialog } from "@/components/programacoes/executar-agora-dialog";
import { HistoricoExecucoes } from "@/components/programacoes/historico-execucoes";
import { nomesEscopo, quantidadeInventario } from "@/lib/inventario-rotulos";
import { formatarDataProgramacao } from "@/lib/recorrencia";
import { nomesRecorrencia } from "@/lib/validacao/programacao";
import { getContexto } from "@/server/contexto";
import { carregarOu404 } from "@/server/tela-localizacao";
import { getUnidadeAtual } from "@/server/unidade-atual";
import {
  listarItensAltoValor,
  obterProgramacao,
} from "@/server/services/programacoes";
import { ultimasContagens } from "@/server/services/itens";

export default async function DetalheProgramacao({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const c = await getUnidadeAtual(await getContexto());
  if (!c) notFound();
  const { id } = await params;
  const p = await carregarOu404(() => obterProgramacao(c, id));
  const gerenciar = c.papel !== "ESTOQUISTA";
  const itens = p.usarAltoValor
    ? await listarItensAltoValor(c)
    : p.itens.map(({ item }) => item);
  const contagens = gerenciar
    ? await ultimasContagens(
        c,
        itens.map(({ id }) => id),
      )
    : null;
  return (
    <div className="space-y-5">
      <Link
        href={"/programacoes?tipo=" + p.tipo}
        className="inline-flex min-h-11 items-center text-emerald-800"
      >
        Programações
      </Link>
      <div className="titulo">
        <h1>{p.nome}</h1>
      </div>
      <dl className="grid grid-cols-2 gap-4 rounded-lg border bg-white p-4 md:grid-cols-3">
        {[
          ["Tipo", p.tipo === "ROTATIVO" ? "Rotativo cíclico" : "Programado"],
          [
            "Escopo",
            p.categoria?.nome ?? p.secao?.nome ?? nomesEscopo[p.escopo],
          ],
          ["Recorrência", nomesRecorrencia[p.recorrencia]],
          ["Situação", p.ativa ? "Ativa" : "Pausada"],
          [
            "Próxima execução",
            formatarDataProgramacao(p.ativa ? p.proximaExecucao : null,false,c.fusoHorario,c.formatoRegional ?? c.idioma),
          ],
          ["Última execução", formatarDataProgramacao(p.ultimaExecucaoEm,false,c.fusoHorario,c.formatoRegional ?? c.idioma)],
        ].map(([nome, valor]) => (
          <div key={nome}>
            <dt className="text-sm text-slate-600">{nome}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
        {p.descricao && (
          <div className="col-span-full">
            <dt className="text-sm text-slate-600">Descrição</dt>
            <dd className="whitespace-pre-wrap">{p.descricao}</dd>
          </div>
        )}
      </dl>
      {gerenciar && (
        <div className="flex flex-wrap gap-2">
          <ExecutarAgoraDialog id={p.id} acao="executar" disponivel={p.ativa} />
          <ExecutarAgoraDialog id={p.id} acao={p.ativa ? "pausar" : "ativar"} />
          <Button asChild className="min-h-11" variant="outline">
            <Link href={"/programacoes/" + id + "/editar"}>Editar</Link>
          </Button>
          <ExecutarAgoraDialog id={p.id} acao="deletar" />
        </div>
      )}
      {p.tipo === "ROTATIVO" && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">
            {p.usarAltoValor ? "Itens de alto valor" : "Itens selecionados"}
          </h2>
          {itens.length === 0 ? (
            <p>Nenhum item disponível nesta unidade.</p>
          ) : (
            <ul className="divide-y rounded-lg border bg-white">
              {itens.map((item) => {
                const contagem = contagens?.get(item.id);
                return (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-x-3 px-4"
                  >
                    <Link
                      className="inline-flex min-h-11 items-center font-medium text-emerald-800"
                      href={"/itens/" + item.id}
                    >
                      {item.codigoInterno} · {item.nome}
                    </Link>
                    {contagens && (
                      <p className="pb-2 text-sm sm:pb-0">
                        {contagem
                          ? `Última contagem em ${formatarDataProgramacao(contagem.confirmadaEm,false,c.fusoHorario,c.formatoRegional ?? c.idioma)} · Divergência ${quantidadeInventario(contagem.divergencia,c.formatoRegional ?? c.idioma)}`
                          : "Sem contagem confirmada"}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Histórico de execuções</h2>
        <HistoricoExecucoes execucoes={p.execucoes} fuso={c.fusoHorario} locale={c.formatoRegional ?? c.idioma} />
      </section>
    </div>
  );
}
