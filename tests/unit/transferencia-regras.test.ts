import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  diferencaPendente,
  quantidadeEmTransito,
} from "@/lib/transferencia-regras";

describe("quantidades da transferência", () => {
  const decimal = (q: string) => new Prisma.Decimal(q);
  const linha = {
    quantidadeEnviada: decimal("3.308"),
    quantidadeRecebida: decimal("1.2"),
    quantidadePerdida: decimal("0.005"),
    quantidadeDevolvida: decimal("1"),
  };
  it("mantém precisão decimal e desconta todas as destinações", () => {
    expect(diferencaPendente(linha).toFixed()).toBe("1.103");
    expect(
      diferencaPendente({ ...linha, quantidadeRecebida: null }).toFixed(),
    ).toBe("2.303");
  });
  it("considera o estado para calcular o trânsito", () => {
    expect(quantidadeEmTransito("EM_TRANSITO", linha).toFixed()).toBe("3.308");
    expect(quantidadeEmTransito("COM_DIVERGENCIA", linha).toFixed()).toBe(
      "1.103",
    );
    expect(quantidadeEmTransito("RECEBIDA", linha).isZero()).toBe(true);
    expect(quantidadeEmTransito("CANCELADA", linha).isZero()).toBe(true);
  });
});
