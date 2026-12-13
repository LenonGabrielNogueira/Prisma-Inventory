import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramacaoForm } from "@/components/programacoes/programacao-form";
import { campoDataProgramacao } from "@/lib/recorrencia";
import { getContexto } from "@/server/contexto";
import { getUnidadeAtual } from "@/server/unidade-atual";
import { carregarOu404 } from "@/server/tela-localizacao";
import { obterEscoposInventario } from "@/server/services/inventarios";
import {
  listarItensProgramacao,
  obterProgramacao,
} from "@/server/services/programacoes";

export default async function EditarProgramacao({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const c = await getUnidadeAtual(await getContexto());
  if (!c || c.papel === "ESTOQUISTA") notFound();
  const { id } = await params;
  const p = await carregarOu404(() => obterProgramacao(c, id));
  const [escopos, itensDisponiveis] = await Promise.all([
    obterEscoposInventario(c),
    p.tipo === "ROTATIVO" ? listarItensProgramacao(c) : [],
  ]);
  const itens = [
    ...new Map(
      [...p.itens.map(({ item }) => item), ...itensDisponiveis].map((item) => [
        item.id,
        item,
      ]),
    ).values(),
  ];
  return (
    <>
      <Link
        href={"/programacoes/" + p.id}
        className="inline-flex min-h-11 items-center text-emerald-800"
      >
        {p.nome}
      </Link>
      <div className="titulo">
        <h1>Editar programação</h1>
      </div>
      <ProgramacaoForm
        tipo={p.tipo}
        {...escopos}
        itens={itens}
        minimo={campoDataProgramacao(new Date(Date.now() + 60000),c.fusoHorario)}
        inicial={{
          id: p.id,
          nome: p.nome,
          descricao: p.descricao,
          escopo: p.escopo,
          recorrencia: p.recorrencia,
          categoriaId: p.categoriaId,
          secaoId: p.secaoId,
          usarAltoValor: p.usarAltoValor,
          data: p.proximaExecucao
            ? campoDataProgramacao(p.proximaExecucao,c.fusoHorario)
            : "",
          itemIds: p.itens.map(({ itemId }) => itemId),
        }}
      />
    </>
  );
}
