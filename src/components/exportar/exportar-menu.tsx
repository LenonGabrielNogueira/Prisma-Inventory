"use client";

import { useSearchParams } from "next/navigation";
import { CompartilharBotao } from "./compartilhar-botao";
import type { RecursoExportacao } from "@/server/exportacao/definicoes";

export function ExportarMenu({ recurso }: { recurso: RecursoExportacao }) {
  const filtros = useSearchParams();
  function url(formato: "pdf" | "csv") {
    const parametros = new URLSearchParams(filtros.toString());
    parametros.delete("pagina");
    parametros.set("formato", formato);
    return `/api/exportar/${recurso}?${parametros}`;
  }
  return (
    <details className="relative">
      <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-md border bg-background px-4 text-sm font-medium">
        Exportar
      </summary>
      <div className="absolute right-0 z-20 mt-1 grid w-max gap-1 rounded-md border bg-card p-2 shadow-md">
        <CompartilharBotao
          url={url("pdf")}
          arquivo={recurso + ".pdf"}
          compartilhar={false}
          rotulo="Baixar PDF"
        />
        <CompartilharBotao
          url={url("csv")}
          arquivo={recurso + ".csv"}
          compartilhar={false}
          rotulo="Baixar CSV"
        />
        <CompartilharBotao
          url={url("pdf")}
          arquivo={recurso + ".pdf"}
          rotulo="Compartilhar PDF"
        />
        <CompartilharBotao
          url={url("csv")}
          arquivo={recurso + ".csv"}
          rotulo="Compartilhar CSV"
        />
      </div>
    </details>
  );
}
