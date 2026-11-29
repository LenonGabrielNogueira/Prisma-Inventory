import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ProgressoInventario } from "@/components/inventarios/progresso-inventario";
import { RodadaAcoes } from "@/components/inventarios/rodada-acoes";
import { MetricasInventario } from "@/components/inventarios/revisao-tabela";
import { nomesEscopo, nomesInventario } from "@/lib/inventario-rotulos";
import { carregarOu404, contextoLocalizacao } from "@/server/tela-localizacao";
import { carregarPainelInventario } from "@/server/services/inventario-contagem";
import { opcoesResolucaoContagem } from "@/server/services/inventario-rodadas";
import { obterRevisaoInventario } from "@/server/services/inventario-relatorio";

export default async function PainelInventario({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, c] = await Promise.all([
    params,
    carregarOu404(contextoLocalizacao),
  ]);
  const {
    inventario: inv,
    total,
    processadas,
  } = await carregarOu404(() => carregarPainelInventario(c, id));
  const gestao = c.papel !== "ESTOQUISTA";
  const contando = inv.status === "EM_CONTAGEM";
  const revisavel = inv.status === "EM_REVISAO" || inv.status === "CONCLUIDO";
  const [opcoes, revisao] = await Promise.all([
    gestao && contando ? opcoesResolucaoContagem(c, id) : [],
    gestao && revisavel ? obterRevisaoInventario(c, id) : null,
  ]);
  return (
    <div className="space-y-5">
      <Link
        href="/inventarios"
        className="inline-flex min-h-11 items-center text-emerald-800"
      >
        ← Inventários
      </Link>
      <div>
        <h1>
          {inv.codigo}
          {inv.nome ? " · " + inv.nome : ""}
        </h1>
        {inv.automatico && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
              Automático
            </span>
            {inv.programacaoId &&
              inv.programacao &&
              !inv.programacao.deletadoEm && (
                <Link
                  className="inline-flex min-h-11 items-center text-emerald-800 underline"
                  href={"/programacoes/" + inv.programacaoId}
                >
                  Programação de origem
                </Link>
              )}
          </div>
        )}
        <p className="subtitulo">
          {inv.unidade.nome} · {nomesEscopo[inv.escopo]}
          {inv.categoria || inv.secao
            ? " · " + (inv.categoria?.nome ?? inv.secao?.nome)
            : ""}{" "}
          · {nomesInventario[inv.status]}
        </p>
      </div>
      <div className="space-y-3 rounded-xl border bg-white p-4">
        <p className="font-semibold">Rodada {inv.rodadaAtual}</p>
        <ProgressoInventario feitas={processadas} total={total} />
        {inv.observacao && (
          <p className="whitespace-pre-wrap">{inv.observacao}</p>
        )}
        {inv.justificativaCancelamento && (
          <p>Motivo do cancelamento: {inv.justificativaCancelamento}</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {contando && (
          <>
            <Button asChild>
              <Link href={`/inventarios/${id}/contar`}>Contar</Link>
            </Button>
            <Button asChild variant="outline">
              <a
                href={`/api/pdf/inventario/${id}/folha`}
                target="_blank"
                rel="noreferrer"
              >
                Folha de contagem
              </a>
            </Button>
          </>
        )}
        {gestao && revisavel && (
          <Button asChild>
            <Link href={`/inventarios/${id}/revisao`}>Ir para revisão</Link>
          </Button>
        )}
      </div>
      {gestao && (contando || inv.status === "EM_REVISAO") && (
        <RodadaAcoes
          id={id}
          rodada={inv.rodadaAtual}
          opcoes={opcoes}
          emContagem={contando}
        />
      )}
      {revisao && <MetricasInventario metricas={revisao.metricas} />}
    </div>
  );
}
