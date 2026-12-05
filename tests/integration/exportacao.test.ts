import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { criarContextoUnidade, limpar, temBanco } from "./apoio";
import { prepararTransferencia } from "./apoio-transferencia";
import { GET } from "@/app/api/exportar/[recurso]/route";
import { prisma } from "@/server/db";
import { criarProgramacao } from "@/server/services/programacoes";
import { garantirMotivosPadrao } from "@/server/services/motivos-quebra";
import type { ContextoUnidade } from "@/types";

const sessao = vi.hoisted(() => ({ contexto: vi.fn() }));
vi.mock("@/server/contexto", () => ({ getContexto: sessao.contexto }));
vi.mock("@/server/unidade-atual", () => ({
  getUnidadeAtual: async (c: ContextoUnidade) => c,
}));

function requisitar(recurso: string, formato: string, filtro = "") {
  return GET(
    new Request(
      `http://localhost/api/exportar/${recurso}?formato=${formato}&${filtro}`,
    ),
    {
      params: Promise.resolve({ recurso }),
    },
  );
}

describe.skipIf(!temBanco)("exportação das listas com PostgreSQL", () => {
  let f: Awaited<ReturnType<typeof prepararTransferencia>>;
  let outra: ContextoUnidade;
  let codigo: string;
  beforeAll(async () => {
    f = await prepararTransferencia();
    outra = await criarContextoUnidade();
    sessao.contexto.mockResolvedValue(f.c);
    await prisma.item.update({
      where: { id: f.item.id },
      data: { nome: "=Mercadoria" },
    });
    await prisma.item.create({
      data: {
        empresaId: f.c.empresaId,
        nome: "Produto zerado",
        codigoInterno: "ZERO",
      },
    });
    await prisma.item.create({
      data: {
        empresaId: outra.empresaId,
        nome: "Exclusivo de outra empresa",
        codigoInterno: "OUTRA",
      },
    });
    await prisma.categoria.create({
      data: { empresaId: f.c.empresaId, nome: "Categoria exportada" },
    });
    await f.lancar({ tipo: "ENTRADA", quantidade: "10" });
    codigo = (await f.enviar()).codigo;
    for (const status of ["EM_CONTAGEM", "CANCELADO"] as const) {
      await prisma.inventario.create({
        data: {
          empresaId: f.c.empresaId,
          unidadeId: f.c.unidadeId,
          criadoPorId: f.c.usuarioId,
          escopo: "GERAL",
          status,
          codigo: "INV-" + status,
        },
      });
    }
    for (const tipo of ["PROGRAMADO", "ROTATIVO"] as const) {
      await criarProgramacao(
        f.c,
        {
          nome: "Teste " + tipo,
          tipo,
          escopo: tipo === "ROTATIVO" ? "ITENS" : "GERAL",
          recorrencia: "SEMANAL",
          proximaExecucao: new Date("2030-01-02T12:00:00Z"),
          ...(tipo === "ROTATIVO" && { usarAltoValor: true }),
        },
        new Date("2030-01-01T12:00:00Z"),
      );
    }
    await garantirMotivosPadrao(f.c.empresaId);
  }, 30000);

  afterAll(async () => {
    if (f) await limpar(f.c);
    if (outra) await limpar(outra);
  }, 60000);

  it.each([
    ["itens", "q=Mercadoria&pagina=999", "'=Mercadoria", "Produto zerado"],
    ["categorias", "", "Categoria exportada", ""],
    ["estoque", "comSaldo=1", "'=Mercadoria;9;UN", "Produto zerado"],
    [
      "movimentacoes",
      "tipo=SAIDA_TRANSFERENCIA",
      "Saída entre unidades",
      ";Entrada;",
    ],
    ["inventarios", "status=EM_CONTAGEM", "INV-EM_CONTAGEM", "INV-CANCELADO"],
    ["programacoes", "tipo=ROTATIVO", "Teste ROTATIVO", "Teste PROGRAMADO"],
    ["transferencias", "aba=enviadas", "TRF-0001", ""],
    ["localizacoes", "", "A-01-P1-01", "D-01-P1-01"],
    ["unidades", "", "Unidade de teste", ""],
    ["motivos-quebra", "", "Descrição", ""],
  ])(
    "exporta %s em CSV e PDF",
    async (recurso, filtro, incluido, excluido) => {
      const csv = await requisitar(recurso, "csv", filtro);
      expect(csv.status).toBe(200);
      const bytes = Buffer.from(await csv.arrayBuffer());
      expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
      const texto = bytes.toString("utf8");
      expect(texto).toContain(incluido);
      if (excluido) expect(texto).not.toContain(excluido);
      expect(texto).not.toContain("Exclusivo de outra empresa");

      const pdf = await requisitar(recurso, "pdf", filtro);
      expect(pdf.status).toBe(200);
      expect(pdf.headers.get("content-type")).toBe("application/pdf");
      expect(
        Buffer.from(await pdf.arrayBuffer())
          .subarray(0, 4)
          .toString(),
      ).toBe("%PDF");
    },
    20000,
  );

  it.each(["categorias", "localizacoes", "unidades", "motivos-quebra"])(
    "%s exporta a mesma lista com query vazia ou parâmetros extras",
    async (recurso) => {
      const semFiltros = await requisitar(recurso, "csv");
      const comExtras = await requisitar(
        recurso,
        "csv",
        "q=&q=ignorado&pagina=",
      );
      expect(semFiltros.status).toBe(200);
      expect(comExtras.status).toBe(200);
      expect(await comExtras.text()).toBe(await semFiltros.text());
    },
  );

  it("fecha os recursos, protege colunas e preserva a unidade e o tenant", async () => {
    expect((await requisitar("constructor", "csv")).status).toBe(404);
    expect((await requisitar("itens", "txt")).status).toBe(400);
    expect(
      await (await requisitar("transferencias", "csv", "aba=receber")).text(),
    ).not.toContain(codigo);
    sessao.contexto.mockResolvedValue({ ...f.c, papel: "ESTOQUISTA" });
    try {
      const itens = await (await requisitar("itens", "csv")).text();
      expect(itens).not.toMatch(/valor unitário|alto valor/i);
      expect((await requisitar("motivos-quebra", "csv")).status).toBe(403);
      sessao.contexto.mockResolvedValue(outra);
      expect(await (await requisitar("itens", "csv")).text()).not.toContain(
        "Mercadoria",
      );
      expect(
        await (await requisitar("transferencias", "csv", "aba=todas")).text(),
      ).not.toContain(codigo);
    } finally {
      sessao.contexto.mockResolvedValue(f.c);
    }
  });

  it("rejeita PDF e CSV acima dos limites", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await prisma.$executeRaw`
        INSERT INTO "Categoria" (id, "empresaId", nome, "atualizadoEm")
        SELECT ${f.c.empresaId} || '-limite-' || n, ${f.c.empresaId}, 'Limite ' || n, now()
        FROM generate_series(1, 20001) n`;
      for (const formato of ["pdf", "csv"]) {
        const resposta = await requisitar("categorias", formato);
        expect(resposta.status).toBe(400);
        expect(await resposta.json()).toMatchObject({
          erro: expect.stringContaining("Refine os filtros"),
        });
      }
    } finally {
      log.mockRestore();
    }
  }, 30000);
});
