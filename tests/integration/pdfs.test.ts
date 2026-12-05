import { criarContextoUnidade, limpar, temBanco } from "./apoio";
import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import type { ContextoUnidade } from "@/types";
import { salvarLocalizacao } from "@/server/services/localizacoes";
import { alterarQr, dadosFicha } from "@/server/services/qrcodes";
import { gerarEtiquetas, gerarFicha } from "@/server/services/pdfs";
import { prepararEstoque } from "./apoio-estoque";
import { inflateSync } from "node:zlib";
import { prepararInventario, revisarCom } from "./apoio-inventario";
import { GET as folhaInventario } from "@/app/api/pdf/inventario/[id]/folha/route";
import { GET as relatorioInventario } from "@/app/api/pdf/inventario/[id]/relatorio/route";
import { GET as romaneio } from "@/app/api/pdf/transferencia/[id]/romaneio/route";
import { prepararTransferencia } from "./apoio-transferencia";
import { receberTransferencia } from "@/server/services/transferencias";

const { contextoPdf } = vi.hoisted(() => ({
  contextoPdf: vi.fn<() => Promise<ContextoUnidade>>(),
}));
vi.mock("@/server/contexto", () => ({ getContexto: contextoPdf }));
vi.mock("@/server/tela-localizacao", () => ({
  contextoLocalizacao: contextoPdf,
}));

function textoPdf(pdf: Buffer) {
  const texto = pdf.toString("latin1");
  return [...texto.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)]
    .flatMap(([, dados]) => {
      const stream = inflateSync(Buffer.from(dados, "latin1")).toString(
        "latin1",
      );
      const decoder = new TextDecoder("windows-1252");
      return [...stream.matchAll(/\[([^\]]+)\]\s*TJ/g)].map(([, linha]) =>
        [...linha.matchAll(/<([0-9a-f]+)>/gi)]
          .map(([, caracteres]) =>
            decoder.decode(Buffer.from(caracteres, "hex")),
          )
          .join(""),
      );
    })
    .join(" ");
}

it.skipIf(!temBanco)(
  "romaneio contém referência, itens, assinaturas e quantidades recebidas e isola empresas",
  async () => {
    const f = await prepararTransferencia();
    const outra = await criarContextoUnidade();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await f.lancar({
        tipo: "ENTRADA",
        quantidade: "2",
        posicaoDestinoId: f.a.id,
      });
      const t = await f.enviar({
        referencia: "Documento TRF",
        itens: [
          {
            itemId: f.item.id,
            posicaoOrigemId: f.a.id,
            quantidade: "2",
          },
        ],
      });
      await receberTransferencia(f.destino, {
        id: t.id,
        itens: [{ id: t.itens[0].id, quantidadeRecebida: "1" }],
      });
      const req = new Request("http://localhost/api/pdf/transferencia");
      const params = { params: Promise.resolve({ id: t.id }) };
      contextoPdf.mockResolvedValue({ ...f.c, papel: "ESTOQUISTA" });
      const response = await romaneio(req, params);
      expect(response.status).toBe(200);
      const pdf = textoPdf(Buffer.from(await response.arrayBuffer())).replace(
        /\s+/g,
        " ",
      );
      for (const termo of [
        t.codigo,
        f.a.codigo,
        f.item.codigoInterno,
        f.item.nome,
        "Documento TRF",
        "Assinatura",
        "Recebida",
        "2 UN",
        "1 UN",
      ])
        expect(pdf).toContain(termo);
      contextoPdf.mockResolvedValue(outra);
      expect((await romaneio(req, params)).status).toBe(404);
    } finally {
      contextoPdf.mockReset();
      log.mockRestore();
      await limpar(f.c);
      await limpar(outra);
    }
  },
  30000,
);

it.skipIf(!temBanco)(
  "rotas de PDF de inventário respeitam cegueira, papéis e empresa",
  async () => {
    const e = await prepararInventario();
    const outra = await criarContextoUnidade();
    const leitor = { ...e.c, papel: "ESTOQUISTA" as const };
    const pedido = new Request("http://localhost/api/pdf/inventario");
    const params = { params: Promise.resolve({ id: e.inv.id }) };
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      contextoPdf.mockResolvedValue(outra);
      expect((await folhaInventario(pedido, params)).status).toBe(404);
      contextoPdf.mockResolvedValue(leitor);
      const folha = await folhaInventario(pedido, params);
      expect(folha.status).toBe(200);
      expect(folha.headers.get("Content-Type")).toBe("application/pdf");
      const cega = Buffer.from(await folha.arrayBuffer());
      expect(cega.subarray(0, 4).toString()).toBe("%PDF");
      const papel = textoPdf(cega);
      expect(papel).toContain("Folha de contagem");
      expect(papel).toContain(e.inv.codigo);
      expect(papel).toContain(e.item.nome);
      expect(papel).not.toMatch(/Esperado|Saldo|Divergência/i);

      await revisarCom(e, "7");
      expect((await relatorioInventario(pedido, params)).status).toBe(403);
      contextoPdf.mockResolvedValue(outra);
      expect((await relatorioInventario(pedido, params)).status).toBe(404);
      contextoPdf.mockResolvedValue(e.c);
      const relatorio = await relatorioInventario(pedido, params);
      expect(relatorio.status).toBe(200);
      expect(relatorio.headers.get("Cache-Control")).toBe("private, no-store");
      const pdf = Buffer.from(await relatorio.arrayBuffer());
      expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
      expect(textoPdf(pdf)).toContain("Relatório de divergências");
      expect(textoPdf(pdf)).toContain("Esperado");
      expect(textoPdf(pdf)).toContain(e.item.nome);
      expect(log).toHaveBeenCalledTimes(3);
    } finally {
      log.mockRestore();
      contextoPdf.mockReset();
      await limpar(e.c);
      await limpar(outra);
    }
  },
  30000,
);
describe.skipIf(!temBanco)("PDFs com autorização e dados reais", () => {
  let c: ContextoUnidade;
  let b: ContextoUnidade;
  beforeAll(async () => {
    c = await criarContextoUnidade();
    b = await criarContextoUnidade();
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://inventario.example");
  });
  afterAll(async () => {
    if (c) await limpar(c);
    if (b) await limpar(b);
    vi.unstubAllEnvs();
  });
  it("gera A4, térmica e ficha para papel de leitura; recusa outra empresa e limite excedido", async () => {
    const secao = await salvarLocalizacao(c, {
      tipo: "SECAO",
      codigo: "A",
      nome: "Seção de impressão",
    });
    const qr = await alterarQr(c, "SECAO", secao.id, "gerar");
    const leitor = { ...c, papel: "ESTOQUISTA" as const };
    for (const formato of ["A4", "TERMICA"]) {
      const pdf = await gerarEtiquetas(leitor, { ids: [qr.id], formato });
      expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    }
    expect(
      (await gerarFicha(leitor, "SECAO", secao.id)).subarray(0, 4).toString(),
    ).toBe("%PDF");
    await expect(
      gerarEtiquetas(b, { ids: [qr.id], formato: "A4" }),
    ).rejects.toThrow();
    await expect(gerarFicha(b, "SECAO", secao.id)).rejects.toThrow();
    await expect(
      gerarEtiquetas(c, { ids: Array(201).fill(qr.id), formato: "A4" }),
    ).rejects.toThrow();
  }, 30000);

  it("leva a quantidade da posição à ficha", async () => {
    const { a, c: estoque, lancar } = await prepararEstoque();
    try {
      await alterarQr(estoque, "POSICAO", a.id, "gerar");
      await lancar({
        tipo: "ENTRADA",
        quantidade: "8",
        posicaoDestinoId: a.id,
      });
      const dados = await dadosFicha(estoque, "POSICAO", a.id);
      expect(dados.itens[0].posicoes[0].quantidade).toBe("8");
      expect(
        (await gerarFicha(estoque, "POSICAO", a.id)).subarray(0, 4).toString(),
      ).toBe("%PDF");
    } finally {
      await limpar(estoque);
    }
  }, 30000);
});
