import type {
  AjusteLinha,
  EscopoInventario,
  StatusInventario,
} from "@prisma/client";

export const nomesEscopo: Record<EscopoInventario, string> = {
  GERAL: "Geral",
  ITENS: "Itens específicos",
  CATEGORIA: "Categoria",
  SECAO: "Seção",
};
export const nomesInventario: Record<StatusInventario, string> = {
  EM_CONTAGEM: "Em contagem",
  EM_REVISAO: "Em revisão",
  CONCLUIDO: "Concluído",
  CANCELADO: "Cancelado",
};
export const nomesAjuste: Record<AjusteLinha, string> = {
  NAO_AVALIADO: "Não avaliado",
  SEM_DIVERGENCIA: "Sem divergência",
  APLICADO: "Aplicado",
  IGNORADO: "Ignorado",
};

export function quantidadeInventario(valor: string | null) {
  return valor?.replace(".", ",") ?? "—";
}

export function dinheiroInventario(valor: string | null) {
  return valor === null
    ? "—"
    : new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
      }).format(valor as `${number}`);
}
