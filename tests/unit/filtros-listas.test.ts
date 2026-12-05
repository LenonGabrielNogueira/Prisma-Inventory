import { expect, it } from "vitest";
import {
  filtrosEstoqueSchema,
  filtrosInventarioSchema,
  filtrosMovimentacaoSchema,
  filtrosProgramacaoSchema,
} from "@/lib/validacao/filtros-listas";
import { filtrosSchema } from "@/lib/validacao/item";
import { filtrosTransferenciaSchema } from "@/lib/validacao/transferencia";

const listas = [
  ["itens", filtrosSchema, { q: "", ordem: "nome", pagina: 1 }],
  ["estoque", filtrosEstoqueSchema, { comSaldo: false }],
  ["movimentações", filtrosMovimentacaoSchema, { pagina: 1 }],
  ["inventários", filtrosInventarioSchema, { pagina: 1 }],
  ["programações", filtrosProgramacaoSchema, { tipo: "PROGRAMADO" }],
  ["transferências", filtrosTransferenciaSchema, { aba: "receber", pagina: 1 }],
] as const;

it.each(listas)(
  "%s usa os padrões com query vazia",
  (_lista, schema, padrao) => {
    expect(schema.parse({})).toEqual(padrao);
  },
);

it.each(listas)(
  "%s ignora parâmetros em branco ou repetidos",
  (_lista, schema, padrao) => {
    const campos = Object.keys(schema.shape);
    for (const valor of ["", "  ", ["1", "1"]]) {
      const query = Object.fromEntries(campos.map((campo) => [campo, valor]));
      expect(schema.parse(query)).toEqual(padrao);
    }
  },
);

it("preserva os filtros de itens com um único valor válido", () => {
  expect(
    filtrosSchema.parse({
      q: " Arruela ",
      categoriaId: "fixadores",
      altoValor: "sim",
      ordem: "data",
      pagina: "2",
    }),
  ).toEqual({
    q: "Arruela",
    categoriaId: "fixadores",
    altoValor: "sim",
    ordem: "data",
    pagina: 2,
  });
});
