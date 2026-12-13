import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  MetricasInventario,
  RevisaoTabela,
} from "@/components/inventarios/revisao-tabela";
import { ResolverLinhaDialog } from "@/components/inventarios/resolver-linha-dialog";
import { AprovarLoteDialog } from "@/components/inventarios/aprovar-lote-dialog";
import { ConflitoDeDados } from "@/lib/erros";
import { carregarOu404, contextoLocalizacao } from "@/server/tela-localizacao";
import { obterRevisaoInventario } from "@/server/services/inventario-relatorio";

export const maxDuration = 60;
export default async function RevisarInventario({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, c] = await Promise.all([
    params,
    carregarOu404(contextoLocalizacao),
  ]);
  if (c.papel === "ESTOQUISTA") notFound();
  const revisao = await carregarOu404(async () => {
    try {
      return await obterRevisaoInventario(c, id);
    } catch (e) {
      if (e instanceof ConflitoDeDados) redirect(`/inventarios/${id}`);
      throw e;
    }
  });
  const pendentes = revisao.linhas.filter(
    (l) =>
      l.ajusteStatus === "NAO_AVALIADO" &&
      l.divergencia &&
      l.divergencia !== "0",
  ).length;
  return (
    <div className="space-y-5">
      <Link
        href={`/inventarios/${id}`}
        className="inline-flex min-h-11 items-center text-emerald-800"
      >
        ← {revisao.inventario.codigo}
      </Link>
      <div className="titulo">
        <h1>Revisão do inventário</h1>
        <Button asChild variant="outline">
          <a
            href={`/api/pdf/inventario/${id}/relatorio`}
            target="_blank"
            rel="noreferrer"
          >
            Relatório de divergências
          </a>
        </Button>
      </div>
      <MetricasInventario metricas={revisao.metricas} locale={revisao.locale} moeda={revisao.moeda} />
      {revisao.inventario.status === "EM_REVISAO" && (
        <div className="flex flex-wrap gap-2">
          <AprovarLoteDialog id={id} quantidade={pendentes} />
          <ResolverLinhaDialog
            id={id}
            acao="concluir"
            texto="Confirma a conclusão? Todos os ajustes pendentes precisam estar resolvidos."
          />
        </div>
      )}
      <RevisaoTabela revisao={revisao} />
    </div>
  );
}
