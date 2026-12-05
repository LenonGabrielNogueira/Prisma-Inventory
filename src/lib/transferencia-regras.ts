import { Prisma } from "@prisma/client";
import type { StatusTransferencia } from "@prisma/client";

export type QuantidadesTransferencia = {
  quantidadeEnviada: Prisma.Decimal;
  quantidadeRecebida: Prisma.Decimal | null;
  quantidadePerdida: Prisma.Decimal;
  quantidadeDevolvida: Prisma.Decimal;
};

export function diferencaPendente(linha: QuantidadesTransferencia) {
  return linha.quantidadeEnviada
    .minus(linha.quantidadeRecebida ?? 0)
    .minus(linha.quantidadePerdida)
    .minus(linha.quantidadeDevolvida);
}

export function quantidadeEmTransito(
  status: StatusTransferencia,
  linha: QuantidadesTransferencia,
) {
  if (status === "EM_TRANSITO") return linha.quantidadeEnviada;
  if (status === "COM_DIVERGENCIA") return diferencaPendente(linha);
  return new Prisma.Decimal(0);
}
