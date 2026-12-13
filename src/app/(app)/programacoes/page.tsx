import Link from "next/link";
import { ExportarMenu } from "@/components/exportar/exportar-menu";
import { filtrosProgramacaoSchema } from "@/lib/validacao/filtros-listas";
import { Button } from "@/components/ui/button";
import { EstadoVazio } from "@/components/comum/estado-vazio";
import { ProgramacaoTabela } from "@/components/programacoes/programacao-tabela";
import { getContexto } from "@/server/contexto";
import { getUnidadeAtual } from "@/server/unidade-atual";
import { listarProgramacoes } from "@/server/services/programacoes";

export default async function Programacoes({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string }>;
}) {
  const c = await getUnidadeAtual(await getContexto());
  if (!c)
    return (
      <EstadoVazio texto="Selecione uma unidade ativa para consultar programações." />
    );
  const { tipo } = filtrosProgramacaoSchema.parse(await searchParams);
  const programacoes = await listarProgramacoes(c, tipo);
  return (
    <>
      <div className="titulo">
        <h1>Programações</h1>
        <ExportarMenu recurso="programacoes" />
        {c.papel !== "ESTOQUISTA" && (
          <Button asChild className="min-h-11">
            <Link href={"/programacoes/nova?tipo=" + tipo}>
              Nova programação
            </Link>
          </Button>
        )}
      </div>
      <nav
        aria-label="Tipos de programação"
        className="mb-4 flex flex-wrap gap-2 border-b"
      >
        {(["PROGRAMADO", "ROTATIVO"] as const).map((valor) => (
          <Link
            key={valor}
            href={"/programacoes?tipo=" + valor}
            aria-current={tipo === valor ? "page" : undefined}
            className={
              "inline-flex min-h-11 items-center border-b-2 px-3 " +
              (tipo === valor
                ? "border-emerald-700 font-semibold text-emerald-800"
                : "border-transparent")
            }
          >
            {valor === "PROGRAMADO" ? "Programados" : "Rotativos cíclicos"}
          </Link>
        ))}
      </nav>
      <ProgramacaoTabela programacoes={programacoes} fuso={c.fusoHorario} locale={c.formatoRegional ?? c.idioma} />
    </>
  );
}
