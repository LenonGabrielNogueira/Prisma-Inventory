import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EstadoVazio } from "@/components/comum/estado-vazio";
import { Paginacao } from "@/components/comum/paginacao";
import { ExportarMenu } from "@/components/exportar/exportar-menu";
import { TransferenciaTabela } from "@/components/transferencias/transferencia-tabela";
import {
  filtrosTransferenciaSchema,
  nomesStatusTransferencia,
} from "@/lib/validacao/transferencia";
import { getContexto } from "@/server/contexto";
import { getUnidadeAtual } from "@/server/unidade-atual";
import { listarTransferencias } from "@/server/services/transferencias";

const abas = { receber: "A receber", enviadas: "Enviadas", todas: "Todas" };
export default async function Transferencias({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [c, query] = await Promise.all([getContexto(), searchParams]);
  const u = await getUnidadeAtual(c);
  if (!u)
    return (
      <EstadoVazio texto="Selecione uma unidade ativa para ver as transferências." />
    );
  const f = filtrosTransferenciaSchema.parse(query);
  const { transferencias, total } = await listarTransferencias(u, f);
  return (
    <>
      <div className="titulo">
        <h1>Transferências</h1>
        <div className="flex flex-wrap gap-2">
          <ExportarMenu recurso="transferencias" />
          <Button asChild className="min-h-11">
            <Link href="/transferencias/nova">Nova transferência</Link>
          </Button>
        </div>
      </div>
      <nav
        aria-label="Transferências por unidade"
        className="mb-4 flex flex-wrap gap-2 border-b"
      >
        {Object.entries(abas).map(([aba, nome]) => (
          <Link
            key={aba}
            href={`/transferencias?aba=${aba}`}
            aria-current={f.aba === aba ? "page" : undefined}
            className={`inline-flex min-h-11 items-center border-b-2 px-3 ${f.aba === aba ? "border-emerald-700 font-semibold" : "border-transparent"}`}
          >
            {nome}
          </Link>
        ))}
      </nav>
      {f.aba !== "receber" && (
        <form className="mb-4 flex flex-wrap items-end gap-2">
          <input type="hidden" name="aba" value={f.aba} />
          <label className="grid gap-1">
            Status
            <select
              name="status"
              defaultValue={f.status ?? ""}
              className="min-h-11 rounded-md border bg-background px-3"
            >
              <option value="">Todos</option>
              {Object.entries(nomesStatusTransferencia).map(([valor, nome]) => (
                <option key={valor} value={valor}>
                  {nome}
                </option>
              ))}
            </select>
          </label>
          <Button variant="outline" className="min-h-11">
            Filtrar
          </Button>
        </form>
      )}
      <TransferenciaTabela transferencias={transferencias} fuso={u.fusoHorario} locale={c.formatoRegional ?? c.idioma} />
      <Paginacao
        total={total}
        pagina={f.pagina}
        parametros={{ aba: f.aba, ...(f.status ? { status: f.status } : {}) }}
      />
    </>
  );
}
