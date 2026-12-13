import Link from "next/link";
import { Bell } from "lucide-react";
import { formatarDataProgramacao } from "@/lib/recorrencia";
import type { AvisoInventario } from "@/server/services/avisos";

export function CardAvisos({
  avisos,
  faixa = false,
  titulo = "Avisos de inventário",
  fuso = "UTC",
  locale = "pt-BR",
}: {
  avisos: AvisoInventario[];
  faixa?: boolean;
  titulo?: string;
  fuso?: string;
  locale?: string;
}) {
  if (faixa && avisos.length === 0) return null;
  return (
    <section
      aria-label={titulo}
      className={
        "mb-5 rounded-xl border p-4 " +
        (faixa ? "border-amber-200 bg-amber-50" : "bg-white")
      }
    >
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Bell size={18} aria-hidden /> {titulo}
      </h2>
      {!avisos.length ? (
        <p className="mt-2 text-sm text-slate-600">
          Nenhum aviso na unidade atual.
        </p>
      ) : (
        <ul className="mt-2 max-h-72 divide-y overflow-y-auto">
          {avisos.map((a) => (
            <li key={a.tipo + a.id} className="py-2">
              <Link
                href={a.href}
                className="inline-flex min-h-11 items-center font-medium text-emerald-800 underline"
              >
                {a.titulo}
              </Link>
              <p className="text-sm text-slate-700">
                <time dateTime={a.data.toISOString()}>
                  {formatarDataProgramacao(a.data,false,fuso,locale)}
                </time>
                {a.motivo && <> · {a.motivo}</>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
