import { z } from "zod";

const id = z.string().trim().min(1).max(100);
const quantidade = z.string().trim().min(1, "Informe a quantidade.").max(40);
const justificativa = z
  .string()
  .trim()
  .min(10, "Informe uma justificativa com pelo menos 10 caracteres.")
  .max(1000);
export const enviarTransferenciaSchema = z.object({
  unidadeOrigemId: id.optional(),
  unidadeDestinoId: id,
  chaveIdempotencia: z.uuid(),
  observacao: z.string().trim().max(2000).optional(),
  referencia: z.string().trim().max(150).optional(),
  itens: z
    .array(
      z.object({
        itemId: id,
        posicaoOrigemId: id.nullish(),
        quantidade,
      }),
    )
    .min(1, "Adicione pelo menos um item.")
    .max(200),
});

export const receberTransferenciaSchema = z.object({
  id,
  itens: z
    .array(
      z.object({
        id,
        quantidadeRecebida: quantidade,
        posicaoDestinoId: id.nullish(),
      }),
    )
    .min(1)
    .max(200),
});

export const resolverTransferenciaSchema = z.object({
  id,
  itens: z
    .array(
      z.discriminatedUnion("tipo", [
        z.object({ id, tipo: z.literal("PERDA"), justificativa }),
        z.object({
          id,
          tipo: z.literal("DEVOLUCAO"),
          justificativa: z.string().trim().max(1000).optional(),
        }),
      ]),
    )
    .min(1)
    .max(200),
});

export const cancelarTransferenciaSchema = z.object({ id, justificativa });

export const statusTransferencia = [
  "EM_TRANSITO",
  "RECEBIDA",
  "COM_DIVERGENCIA",
  "CANCELADA",
] as const;
export const nomesStatusTransferencia = {
  EM_TRANSITO: "Em trânsito",
  RECEBIDA: "Recebida",
  COM_DIVERGENCIA: "Com divergência",
  CANCELADA: "Cancelada",
} as const;

export const filtrosTransferenciaSchema = z.object({
  aba: z.enum(["receber", "enviadas", "todas"]).catch("receber"),
  status: z.enum(statusTransferencia).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(100000).catch(1),
});
