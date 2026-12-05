"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { executarAcaoUnidade } from "@/server/acoes-unidade";
import {
  cancelarTransferenciaSchema,
  enviarTransferenciaSchema,
  receberTransferenciaSchema,
  resolverTransferenciaSchema,
} from "@/lib/validacao/transferencia";
import {
  cancelarTransferencia,
  enviarTransferencia,
  receberTransferencia,
  resolverDivergenciaTransferencia,
} from "@/server/services/transferencias";
import type { ContextoUnidade, Resultado } from "@/types";

async function executar<S extends z.ZodType>(
  schema: S,
  entrada: unknown,
  operar: (c: ContextoUnidade, dados: z.output<S>) => Promise<{ id: string }>,
): Promise<Resultado<string>> {
  let id = "";
  const r = await executarAcaoUnidade(schema, entrada, async (c, dados) => {
    id = (await operar(c, dados)).id;
    for (const rota of [
      "/transferencias",
      "/estoque",
      "/itens",
      "/movimentacoes",
      "/dashboard",
    ])
      revalidatePath(rota);
    revalidatePath(`/transferencias/${id}`);
    revalidatePath(`/transferencias/${id}/receber`);
  });
  return r.ok ? { ok: true, data: id } : r;
}

export async function enviar(entrada: unknown) {
  return executar(enviarTransferenciaSchema, entrada, enviarTransferencia);
}

export async function receber(entrada: unknown) {
  return executar(receberTransferenciaSchema, entrada, receberTransferencia);
}

export async function resolver(entrada: unknown) {
  return executar(
    resolverTransferenciaSchema,
    entrada,
    resolverDivergenciaTransferencia,
  );
}

export async function cancelar(entrada: unknown) {
  return executar(cancelarTransferenciaSchema, entrada, cancelarTransferencia);
}
