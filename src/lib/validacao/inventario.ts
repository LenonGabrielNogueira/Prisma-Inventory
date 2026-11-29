import { z } from "zod";
import { AppError } from "@/lib/erros";

export const idInventarioSchema = z.string().trim().min(1).max(100);
export const rodadaSchema = z.coerce.number().int().min(1).max(2147483647);
export const justificativaObrigatoriaSchema = z
  .string()
  .trim()
  .min(1, "Informe a justificativa.")
  .max(450);
export const justificativaInventarioSchema = justificativaObrigatoriaSchema.min(
  10,
  "Informe uma justificativa com pelo menos 10 caracteres.",
);
export const justificativaOpcionalSchema = z
  .string()
  .trim()
  .max(450)
  .optional();
const descricao = {
  nome: z.string().trim().max(120).optional(),
  observacao: z.string().trim().max(2000).optional(),
};
export const criarInventarioSchema = z.discriminatedUnion("escopo", [
  z.object({ ...descricao, escopo: z.literal("GERAL") }),
  z.object({
    ...descricao,
    escopo: z.literal("CATEGORIA"),
    categoriaId: idInventarioSchema,
  }),
  z.object({
    ...descricao,
    escopo: z.literal("SECAO"),
    secaoId: idInventarioSchema,
  }),
  z.object({
    ...descricao,
    escopo: z.literal("ITENS"),
    itemIds: z
      .array(idInventarioSchema)
      .min(1, "Selecione pelo menos um item.")
      .max(200)
      .transform((ids) => [...new Set(ids)]),
  }),
]);
export type EntradaInventario = z.input<typeof criarInventarioSchema>;
export const contagemSchema = z.object({
  rodada: rodadaSchema,
  quantidade: z.string().trim().min(1, "Informe a quantidade.").max(40),
});
export const extraSchema = contagemSchema.extend({
  itemId: idInventarioSchema,
  posicaoId: idInventarioSchema.nullable(),
});

export function validarInventario<S extends z.ZodType>(
  schema: S,
  entrada: unknown,
): z.output<S> {
  const r = schema.safeParse(entrada);
  if (!r.success)
    throw new AppError(
      r.error.issues[0]?.message ?? "Dados de inventário inválidos.",
    );
  return r.data;
}
