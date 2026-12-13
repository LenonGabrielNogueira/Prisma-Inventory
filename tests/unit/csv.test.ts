import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { gerarCsv } from "@/server/exportacao/csv";

describe("CSV para Excel", () => {
  it("usa BOM, ponto e vírgula, aspas, CRLF, decimal e data de São Paulo", () => {
    expect(
      gerarCsv(
        ["Item", "Qtd", "Data"],
        [
          [
            'Mola; "azul"\npequena',
            new Prisma.Decimal("1.125"),
            new Date("2026-12-06T02:05:00Z"),
          ],
        ],
        "pt-BR",
        "America/Sao_Paulo",
      ),
    ).toBe(
      '\uFEFFItem;Qtd;Data\r\n"Mola; ""azul""\npequena";1,125;05/12/2026 23:05\r\n',
    );
  });
  it("protege texto com prefixos de fórmula e preserva números negativos", () => {
    expect(
      gerarCsv(
        ["Expressões"],
        [["=1"], ["+1"], ["-1"], ["@1"], ["\t=1"], ["\r=1"], [-1.5]],
      ),
    ).toBe(
      "\uFEFFExpressões\r\n'=1\r\n'+1\r\n'-1\r\n'@1\r\n'\t=1\r\n\"'\r=1\"\r\n-1,5\r\n",
    );
  });
});
