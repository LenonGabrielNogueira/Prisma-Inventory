import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramacaoForm } from "@/components/programacoes/programacao-form";
import { EstadoVazio } from "@/components/comum/estado-vazio";
import { campoDataProgramacao } from "@/lib/recorrencia";
import { getContexto } from "@/server/contexto";
import { getUnidadeAtual } from "@/server/unidade-atual";
import { obterEscoposInventario } from "@/server/services/inventarios";
import { listarItensProgramacao } from "@/server/services/programacoes";

export default async function NovaProgramacao({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string }>;
}) {
  const c = await getContexto();
  if (c.papel === "ESTOQUISTA") notFound();
  const unidade = await getUnidadeAtual(c);
  if (!unidade)
    return (
      <EstadoVazio texto="Selecione uma unidade ativa para criar uma programação." />
    );
  const tipo =
    (await searchParams).tipo === "ROTATIVO" ? "ROTATIVO" : "PROGRAMADO";
  const [escopos, itens] = await Promise.all([
    obterEscoposInventario(unidade),
    tipo === "ROTATIVO" ? listarItensProgramacao(unidade) : [],
  ]);
  return (
    <>
      <Link
        href={"/programacoes?tipo=" + tipo}
        className="inline-flex min-h-11 items-center text-emerald-800"
      >
        Programações
      </Link>
      <div className="titulo">
        <h1>
          {tipo === "ROTATIVO"
            ? "Novo rotativo cíclico"
            : "Novo inventário programado"}
        </h1>
      </div>
      <ProgramacaoForm
        tipo={tipo}
        {...escopos}
        itens={itens}
        minimo={campoDataProgramacao(new Date(Date.now() + 60000),unidade.fusoHorario)}
      />
    </>
  );
}
