import type { ZodIssue } from "zod";

export type TraduzirValidacao = (chave: string, valores?: Record<string, string | number>) => string;

export function mensagemValidacao(issue: ZodIssue | undefined, t: TraduzirValidacao) {
  if (!issue) return t("entrada.invalida");
  if (issue.code === "too_small")
    return t("validacao.minimo", { minimo: String(issue.minimum) });
  if (issue.code === "too_big")
    return t("validacao.maximo", { maximo: String(issue.maximum) });
  if (issue.code === "invalid_type") return t("validacao.tipo");
  if (issue.code === "invalid_format") return t("validacao.formato");
  if (issue.code === "unrecognized_keys") return t("validacao.chaves");
  return issue.message;
}
