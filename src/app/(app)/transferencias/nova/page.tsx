import Link from "next/link";
import { EstadoVazio } from "@/components/comum/estado-vazio";
import { TransferenciaForm } from "@/components/transferencias/transferencia-form";
import { getContexto } from "@/server/contexto";
import { getUnidadeAtual } from "@/server/unidade-atual";
import { listarPosicoes } from "@/server/services/posicoes";
import { listarUnidades } from "@/server/services/unidades";

export default async function NovaTransferencia() {
  const c = await getContexto();
  const u = await getUnidadeAtual(c);
  if (!u)
    return (
      <EstadoVazio texto="Selecione uma unidade ativa para enviar a transferência." />
    );
  const [unidades, posicoes] = await Promise.all([
    listarUnidades(c),
    listarPosicoes(u),
  ]);
  const origem = unidades.find((unidade) => unidade.id === u.unidadeId)!;
  const destinos = unidades.filter(
    (unidade) => unidade.ativa && unidade.id !== origem.id,
  );
  return (
    <>
      <Link
        href="/transferencias"
        className="mb-3 inline-flex min-h-11 items-center text-emerald-800 underline"
      >
        ← Transferências
      </Link>
      <div className="titulo">
        <h1>Nova transferência</h1>
      </div>
      {destinos.length ? (
        <TransferenciaForm
          origem={{ id: origem.id, nome: origem.nome }}
          destinos={destinos.map(({ id, nome }) => ({ id, nome }))}
          posicoes={posicoes.map(({ id, codigo }) => ({ id, codigo }))}
          locale={c.formatoRegional ?? c.idioma}
        />
      ) : (
        <EstadoVazio texto="Cadastre outra unidade ativa para enviar uma transferência." />
      )}
    </>
  );
}
