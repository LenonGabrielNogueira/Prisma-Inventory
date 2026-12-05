import "./mensagens";
import { z } from "zod";
export const itemSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome.").max(160),
  descricao: z.string().trim().max(2000).optional(),
  categoriaId: z.string().optional(),
  unidadeMedida: z.string().trim().min(1).max(10).default("UN"),
  valorUnitario: z
    .string()
    .regex(
      /^$|^\d{1,10}([.,]\d{1,2})?$/,
      "Informe um valor válido com até duas casas decimais.",
    )
    .optional(),
  altoValor: z.boolean().default(false),
  imagemUrl: z
    .union([z.literal(""), z.string().url().startsWith("https://")])
    .optional(),
  ativo: z.boolean().default(true),
});
export const filtrosSchema = z.object({
  altoValor: z.enum(["sim", "nao"]).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(100000).catch(1),
  categoriaId: z.string().trim().min(1).optional().catch(undefined),
  q: z.preprocess(
    (v) => (Array.isArray(v) ? undefined : v),
    z.string().trim().max(100).default(""),
  ),
  ordem: z.enum(["nome", "data"]).catch("nome"),
});
