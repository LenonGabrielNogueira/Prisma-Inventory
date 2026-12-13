"use server";
import { z } from "zod";
import { executarAcao } from "@/server/acoes";
import { salvarConfiguracaoRegional, confirmarConfiguracaoRegional } from "@/server/services/configuracao-regional";
const schema = z.object({ idiomaPadrao: z.enum(["pt-BR", "en"]), moeda: z.enum(["BRL", "USD", "EUR", "GBP", "CAD", "MXN", "CHF"]), confirmarMoeda: z.string().optional() });
export async function salvar(d: unknown) { return executarAcao(schema, d, salvarConfiguracaoRegional); }
export async function confirmar() { return executarAcao(z.object({}).default({}), {}, c => confirmarConfiguracaoRegional(c)); }
