import { z } from "zod";
import { lerDataProgramacao } from "@/lib/recorrencia";
import { idInventarioSchema } from "./inventario";

export const tiposProgramacao = z.enum(["PROGRAMADO", "ROTATIVO"]);
export const recorrencias = z.enum(["UNICA", "SEMANAL", "QUINZENAL", "MENSAL"]);
export const programacaoSchema = z
  .object({
    tipo: tiposProgramacao,
    nome: z.string().trim().min(1, "Informe o nome.").max(100),
    descricao: z.string().trim().max(2000).optional(),
    escopo: z.enum(["GERAL", "CATEGORIA", "SECAO", "ITENS"]),
    categoriaId: idInventarioSchema.optional(),
    secaoId: idInventarioSchema.optional(),
    usarAltoValor: z.boolean().default(false),
    itemIds: z.array(idInventarioSchema).max(200).default([]),
    recorrencia: recorrencias,
    proximaExecucao: z.union([
      z.date(),
      z.string().transform((valor, ctx) => {
        const data = lerDataProgramacao(valor);
        if (data) return data;
        ctx.addIssue({
          code: "custom",
          message: "Informe uma data e hora válidas em São Paulo.",
        });
        return z.NEVER;
      }),
    ]),
  })
  .superRefine((d, ctx) => {
    const erro = (message: string) => ctx.addIssue({ code: "custom", message });
    if (d.tipo === "ROTATIVO") {
      if (d.escopo !== "ITENS" || d.recorrencia === "UNICA")
        erro("O rotativo exige escopo de itens e recorrência periódica.");
      if (!d.usarAltoValor && !d.itemIds.length)
        erro("Selecione itens ou use todos os itens de alto valor.");
    } else if (d.escopo === "ITENS" || d.usarAltoValor || d.itemIds.length) {
      erro("O programado deve ter escopo geral, de categoria ou de seção.");
    }
    if (
      Boolean(d.categoriaId) !== (d.escopo === "CATEGORIA") ||
      Boolean(d.secaoId) !== (d.escopo === "SECAO")
    )
      erro("Informe a categoria ou seção correspondente ao escopo.");
  });

export const nomesRecorrencia = {
  UNICA: "Única",
  SEMANAL: "Semanal",
  QUINZENAL: "Quinzenal",
  MENSAL: "Mensal",
} as const;
