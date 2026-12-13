import Link from "next/link";
import { ExportarMenu } from "@/components/exportar/exportar-menu";
import { filtrosMovimentacao } from "@/lib/validacao/filtros-listas";
import { Button } from "@/components/ui/button";
import { EstadoVazio } from "@/components/comum/estado-vazio";
import { Paginacao } from "@/components/comum/paginacao";
import { FiltrosMovimentacao } from "@/components/movimentacoes/filtros-movimentacao";
import { HistoricoTabela } from "@/components/movimentacoes/historico-tabela";
import { getContexto } from "@/server/contexto";
import { getUnidadeAtual } from "@/server/unidade-atual";
import {
  listarMovimentacoes,
  opcoesHistorico,
} from "@/server/services/movimentacoes";

export default async function Movimentacoes({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [c, query] = await Promise.all([getContexto(), searchParams]);
  const u = await getUnidadeAtual(c);
  if (!u)
    return (
      <EstadoVazio texto="Cadastre e selecione uma unidade ativa para consultar movimentações." />
    );
  const p = Object.fromEntries(
    Object.entries(query).filter(
      (v): v is [string, string] => typeof v[1] === "string" && !!v[1],
    ),
  );
  const filtro = filtrosMovimentacao(query);
  const [historico, opcoes] = await Promise.all([
    listarMovimentacoes(u, filtro),
    opcoesHistorico(u),
  ]);
  return (
    <>
      <div className="titulo">
        <h1>Movimentações</h1>
        <div className="flex flex-wrap gap-2">
          <ExportarMenu recurso="movimentacoes" />
          {c.papel !== "ESTOQUISTA" && (
            <Button asChild variant="outline">
              <Link href="/configuracoes/motivos-quebra">
                Motivos de quebra
              </Link>
            </Button>
          )}
          <Button asChild>
            <Link href="/movimentacoes/nova">Nova movimentação</Link>
          </Button>
        </div>
      </div>
      <FiltrosMovimentacao parametros={p} {...opcoes} />
      <HistoricoTabela movimentos={historico.movimentacoes} locale={c.formatoRegional ?? c.idioma} fuso={u.fusoHorario} />
      <Paginacao
        pagina={filtro.pagina}
        total={historico.total}
        parametros={p}
      />
    </>
  );
}
