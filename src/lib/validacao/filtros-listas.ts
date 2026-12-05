import { StatusInventario } from "@prisma/client";
import { z } from "zod";
import { tiposMovimentacao } from "@/lib/movimentacao-regras";

export type ParametrosLista = Record<string, string | string[] | undefined>;
const texto = z.string().trim().min(1).optional().catch(undefined);
const pagina = (max: number) =>
  z.coerce.number().int().min(1).max(max).catch(1);

export const filtrosEstoqueSchema = z.object({
  categoriaId: texto,
  comSaldo: z
    .preprocess(
      (v) =>
        typeof v === "string" &&
        ["1", "true", "on"].includes(v.trim().toLowerCase()),
      z.boolean(),
    )
    .default(false),
});
export const filtrosInventarioSchema = z.object({
  status: z.enum(StatusInventario).optional().catch(undefined),
  pagina: pagina(100000),
});
export const filtrosProgramacaoSchema = z.object({
  tipo: z.enum(["PROGRAMADO", "ROTATIVO"]).catch("PROGRAMADO"),
});
const dia = z.iso.date().optional().catch(undefined);
const inicioDoDia = (v?: string) =>
  v ? new Date(v + "T00:00:00-03:00") : undefined;
export const filtrosMovimentacaoSchema = z.object({
  tipo: z.enum(tiposMovimentacao).optional().catch(undefined),
  itemId: texto,
  usuarioId: texto,
  inventarioId: texto,
  posicaoId: texto,
  inicio: dia,
  fim: dia,
  pagina: pagina(1000000),
});
export function filtrosMovimentacao(query: ParametrosLista) {
  const { inicio, fim, posicaoId, ...f } =
    filtrosMovimentacaoSchema.parse(query);
  const fimExclusivo = inicioDoDia(fim);
  fimExclusivo?.setUTCDate(fimExclusivo.getUTCDate() + 1);
  return {
    ...f,
    posicaoId: posicaoId === "sem-posicao" ? null : posicaoId,
    inicio: inicioDoDia(inicio),
    fim: fimExclusivo,
  };
}
