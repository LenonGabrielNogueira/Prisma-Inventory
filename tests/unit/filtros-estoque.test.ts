import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import Estoque from "@/app/(app)/estoque/page";
import { GET } from "@/app/api/exportar/[recurso]/route";

const { contexto, listarEstoque } = vi.hoisted(() => ({
  contexto: {
    empresaId: "empresa",
    usuarioId: "usuario",
    unidadeId: "unidade",
    papel: "ADMIN",
  },
  listarEstoque: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/server/contexto", () => ({ getContexto: async () => contexto }));
vi.mock("@/server/unidade-atual", () => ({
  getUnidadeAtual: async () => contexto,
}));
vi.mock("@/server/services/categorias", () => ({
  listarCategorias: async () => [],
}));
vi.mock("@/server/services/saldos", () => ({ listarEstoque }));
vi.mock("@/components/exportar/exportar-menu", () => ({
  ExportarMenu: () => null,
}));

beforeEach(() => {
  listarEstoque.mockClear();
});

it.each([
  ["", false],
  ["comSaldo=1", true],
  ["comSaldo=true", true],
  ["comSaldo=on", true],
  ["comSaldo=", false],
  ["comSaldo=1&comSaldo=1", false],
] as const)(
  "aplica a query %j igualmente na página e na exportação",
  async (query, comSaldo) => {
    const url = new URL("http://localhost/api/exportar/estoque?" + query);
    const valores = url.searchParams.getAll("comSaldo");
    const searchParams = valores.length
      ? { comSaldo: valores.length === 1 ? valores[0] : valores }
      : {};
    const html = renderToStaticMarkup(
      await Estoque({ searchParams: Promise.resolve(searchParams) }),
    );
    expect(html.includes('checked=""')).toBe(comSaldo);

    url.searchParams.set("formato", "csv");
    const arquivo = await GET(new Request(url), {
      params: Promise.resolve({ recurso: "estoque" }),
    });
    expect(arquivo.status).toBe(200);
    expect(listarEstoque).toHaveBeenCalledTimes(2);
    expect(listarEstoque).toHaveBeenNthCalledWith(1, contexto, {
      categoriaId: undefined,
      comSaldo,
    });
    expect(listarEstoque).toHaveBeenNthCalledWith(
      2,
      contexto,
      expect.objectContaining({ comSaldo }),
      { limite: 20001 },
    );
  },
);
