import Link from "next/link";
import { redirect } from "next/navigation";
import { ContagemLista } from "@/components/inventarios/contagem-lista";
import { ConflitoDeDados } from "@/lib/erros";
import { carregarOu404, contextoLocalizacao } from "@/server/tela-localizacao";
import {
  carregarContagem,
  listarPosicoesContagem,
} from "@/server/services/inventario-contagem";

export default async function Contar({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, c] = await Promise.all([
    params,
    carregarOu404(contextoLocalizacao),
  ]);
  const { inventario, linhas, posicoes } = await carregarOu404(async () => {
    try {
      const [dados, posicoes] = await Promise.all([
        carregarContagem(c, id),
        listarPosicoesContagem(c, id),
      ]);
      return { ...dados, posicoes };
    } catch (e) {
      if (e instanceof ConflitoDeDados) redirect(`/inventarios/${id}`);
      throw e;
    }
  });
  return (
    <>
      <Link
        href={`/inventarios/${id}`}
        className="inline-flex min-h-11 items-center text-emerald-800"
      >
        ← {inventario.codigo}
      </Link>
      <div className="titulo">
        <div>
          <h1>Contagem</h1>
          <p className="subtitulo">
            {inventario.unidade.nome} · Rodada {inventario.rodadaAtual}
          </p>
        </div>
      </div>
      <ContagemLista
        key={inventario.rodadaAtual}
        id={id}
        rodada={inventario.rodadaAtual}
        linhas={linhas}
        unidadeId={c.unidadeId}
        posicoes={posicoes}
        exigePosicao={inventario.escopo === "SECAO"}
        locale={c.formatoRegional ?? c.idioma}
      />
    </>
  );
}
