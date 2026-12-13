import Link from "next/link";
import { EstadoVazio } from "@/components/comum/estado-vazio";
import { ReceberForm } from "@/components/transferencias/receber-form";
import { TrocarUnidade } from "@/components/transferencias/trocar-unidade";
import { getContexto } from "@/server/contexto";
import { carregarOu404 } from "@/server/tela-localizacao";
import { getUnidadeAtual } from "@/server/unidade-atual";
import { obterTransferencia } from "@/server/services/transferencias";
import { listarPosicoes } from "@/server/services/posicoes";

export default async function ReceberTransferencia({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [c, { id }] = await Promise.all([getContexto(), params]);
  const [t, u] = await Promise.all([
    carregarOu404(() => obterTransferencia(c, id)),
    getUnidadeAtual(c),
  ]);
  return (
    <>
      <Link
        href={`/transferencias/${id}`}
        className="mb-3 inline-flex min-h-11 items-center text-emerald-800 underline"
      >
        ← {t.codigo}
      </Link>
      <div className="titulo">
        <h1>Receber {t.codigo}</h1>
      </div>
      <p className="mb-4">
        {t.unidadeOrigem.nome} → {t.unidadeDestino.nome}
      </p>
      {t.status !== "EM_TRANSITO" ? (
        <EstadoVazio texto="Esta transferência já saiu do trânsito." />
      ) : u?.unidadeId !== t.unidadeDestinoId ? (
        <TrocarUnidade
          unidade={t.unidadeDestino}
          href={`/transferencias/${id}/receber`}
        />
      ) : (
        <ReceberForm
          id={id}
          unidadeId={u.unidadeId}
          posicoes={(await listarPosicoes(u)).map(({ id, codigo }) => ({
            id,
            codigo,
          }))}
          linhas={t.itens.map((l) => ({
            id: l.id,
            nome: l.item.nome,
            codigo: l.item.codigoInterno,
            medida: l.item.unidadeMedida,
            enviada: l.quantidadeEnviada.toFixed(),
          }))}
          locale={c.formatoRegional ?? c.idioma}
        />
      )}
    </>
  );
}
