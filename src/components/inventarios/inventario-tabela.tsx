import Link from "next/link";
import { nomesEscopo, nomesInventario } from "@/lib/inventario-rotulos";
import type { listarInventarios } from "@/server/services/inventarios";
import { ProgressoInventario } from "./progresso-inventario";

export function InventarioTabela({
  inventarios,
}: {
  inventarios: Awaited<ReturnType<typeof listarInventarios>>["inventarios"];
}) {
  return (
    <ul className="lista">
      {inventarios.map((i) => (
        <li key={i.id}>
          <Link
            href={"/inventarios/" + i.id}
            className="grid gap-3 rounded-xl border bg-white p-4 hover:border-emerald-700 sm:grid-cols-3 sm:items-center"
          >
            <div>
              <strong>{i.codigo}</strong>
              {i.automatico && (
                <span className="ml-2 rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
                  Automático
                </span>
              )}
              {i.nome && <p>{i.nome}</p>}
            </div>
            <p className="text-sm text-slate-600">
              {nomesEscopo[i.escopo]} · {nomesInventario[i.status]} · Rodada{" "}
              {i.rodadaAtual}
            </p>
            <ProgressoInventario feitas={i.processadas} total={i.total} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
