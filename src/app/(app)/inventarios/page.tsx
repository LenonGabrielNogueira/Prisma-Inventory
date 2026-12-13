import { CardAvisos } from "@/components/avisos/card-avisos";
import { listarAvisos } from "@/server/services/avisos";
import Link from "next/link";
import { ExportarMenu } from "@/components/exportar/exportar-menu";
import { filtrosInventarioSchema } from "@/lib/validacao/filtros-listas";
import { EstadoVazio } from "@/components/comum/estado-vazio";
import { Paginacao } from "@/components/comum/paginacao";
import { InventarioTabela } from "@/components/inventarios/inventario-tabela";
import { Button } from "@/components/ui/button";
import { nomesInventario } from "@/lib/inventario-rotulos";
import { getContexto } from "@/server/contexto";
import { listarInventarios } from "@/server/services/inventarios";
import { getUnidadeAtual } from "@/server/unidade-atual";

export default async function Inventarios({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; pagina?: string }>;
}) {
  const [c, p] = await Promise.all([getContexto(), searchParams]);
  const u = await getUnidadeAtual(c);
  if (!u)
    return (
      <EstadoVazio texto="Cadastre e selecione uma unidade ativa para ver inventários." />
    );
  const { status, pagina } = filtrosInventarioSchema.parse(p);
  const [{ inventarios, total }, avisos] = await Promise.all([
    listarInventarios(u, status, pagina),
    listarAvisos(u),
  ]);
  return (
    <>
      <div className="titulo">
        <h1>Inventários</h1>
        <ExportarMenu recurso="inventarios" />
        {c.papel !== "ESTOQUISTA" && (
          <Button asChild>
            <Link href="/inventarios/novo">Novo inventário</Link>
          </Button>
        )}
      </div>
      <CardAvisos
        avisos={avisos.filter((a) => !a.tipo.startsWith("TRANSFERENCIA_"))}
        faixa
        fuso={u.fusoHorario}
        locale={c.formatoRegional ?? c.idioma}
      />
      <form className="mb-5 flex flex-wrap items-end gap-3">
        <label className="min-w-0">
          Status
          <select name="status" defaultValue={status ?? ""} className="block">
            <option value="">Todos</option>
            {Object.entries(nomesInventario).map(([value, nome]) => (
              <option value={value} key={value}>
                {nome}
              </option>
            ))}
          </select>
        </label>
        <Button variant="outline">Filtrar</Button>
      </form>
      {inventarios.length ? (
        <InventarioTabela inventarios={inventarios} />
      ) : (
        <EstadoVazio texto="Nenhum inventário encontrado." />
      )}
      <Paginacao
        pagina={pagina}
        total={total}
        parametros={status ? { status } : {}}
      />
    </>
  );
}
