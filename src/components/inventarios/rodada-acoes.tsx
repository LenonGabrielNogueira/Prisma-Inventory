import { ResolverLinhaDialog } from "./resolver-linha-dialog";

export function RodadaAcoes({
  id,
  rodada,
  opcoes,
  emContagem,
}: {
  id: string;
  rodada: number;
  opcoes: { id: string; nome: string; temContagem: boolean }[];
  emContagem: boolean;
}) {
  const confirmaveis = opcoes.filter((l) => l.temContagem);
  return (
    <div className="flex flex-wrap gap-2">
      {emContagem && (
        <>
          <ResolverLinhaDialog
            id={id}
            acao="encerrar"
            rodada={rodada}
            texto={`Confirma o encerramento da rodada ${rodada}? As linhas que precisarem de recontagem entrarão na próxima rodada.`}
          />
          {!!opcoes.length && (
            <ResolverLinhaDialog
              id={id}
              acao="dispensar"
              rodada={rodada}
              opcoes={opcoes}
              texto="A linha dispensada ficará fora dos ajustes."
            />
          )}
          {!!confirmaveis.length && (
            <ResolverLinhaDialog
              id={id}
              acao="confirmar"
              rodada={rodada}
              opcoes={confirmaveis}
              texto="A última contagem registrada será usada como contagem confirmada."
            />
          )}
        </>
      )}
      <ResolverLinhaDialog
        id={id}
        acao="cancelar"
        texto="Confirma o cancelamento deste inventário?"
      />
    </div>
  );
}
