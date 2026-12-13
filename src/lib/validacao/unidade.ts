import "./mensagens";
import { z } from "zod";
import { fusoValido } from "@/lib/i18n/fuso";
export const cadastroSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome.").max(100),
  cnpj: z
    .string()
    .trim()
    .regex(/^$|^\d{14}$/, "Informe 14 números para o CNPJ.")
    .optional(),
  ativa: z.boolean().default(true),
  fusoHorario: z.string().refine(fusoValido, "Selecione um fuso horário IANA válido.").default("America/Sao_Paulo"),
});
