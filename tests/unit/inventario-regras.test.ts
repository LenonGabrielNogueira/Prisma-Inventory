import { expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import {
  avaliarLinha,
  calcularDelta,
  validarQuantidadeContagem,
} from "@/lib/inventario-regras";

const d = (v: number) => new Prisma.Decimal(v);
it("confirma quando a contagem bate com a referÃªncia", () => {
  expect(avaliarLinha({ quantidade: d(5), saldoSistema: d(5) })).toMatchObject({
    status: "CONFIRMADA",
    ajusteStatus: "SEM_DIVERGENCIA",
  });
});
it("confirma divergÃªncia quando duas rodadas seguidas repetem a quantidade", () => {
  expect(
    avaliarLinha(
      { quantidade: d(8), saldoSistema: d(5) },
      { quantidade: d(8) },
    ),
  ).toMatchObject({ divergencia: d(3), ajusteStatus: "NAO_AVALIADO" });
});
it("reconta quando os valores nÃ£o coincidem", () => {
  expect(
    avaliarLinha(
      { quantidade: d(2), saldoSistema: d(5) },
      { quantidade: d(3) },
    ),
  ).toEqual({ status: "PENDENTE" });
  expect(avaliarLinha({ quantidade: d(2), saldoSistema: d(5) })).toEqual({
    status: "PENDENTE",
  });
});
it("calcula o delta com sinal e valida inteiros e precisÃ£o", () => {
  expect(calcularDelta(d(5), d(8))).toEqual(d(-3));
  expect(validarQuantidadeContagem("0", "UN")).toEqual(d(0));
  expect(validarQuantidadeContagem("1.125", "KG").toFixed()).toBe("1.125");
  for (const q of ["-1", "1.125", "100000000000"])
    expect(() => validarQuantidadeContagem(q, "UN")).toThrow();
  expect(() => validarQuantidadeContagem("1.1255", "KG")).toThrow();
});

