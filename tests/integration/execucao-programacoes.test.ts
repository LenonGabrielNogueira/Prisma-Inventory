import { criarContextoUnidade, limpar, temBanco } from "./apoio";
import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/server/db";
import { criarInventario } from "@/server/services/inventarios";
import {
  alterarSituacaoProgramacao,
  criarProgramacao,
} from "@/server/services/programacoes";
import {
  executarAgora,
  executarProgramacao,
  executarVencidas,
} from "@/server/services/programacoes-execucao";
import type { ContextoUnidade } from "@/types";
import { prepararEstoque } from "./apoio-estoque";

const inicio = new Date("2020-01-01T12:00:00Z");
const prevista = new Date("2020-01-02T12:00:00Z");
const depois = new Date("2020-02-01T12:00:00Z");
const entrada = {
  nome: "Contagem",
  tipo: "PROGRAMADO",
  escopo: "GERAL",
  recorrencia: "SEMANAL",
  proximaExecucao: prevista,
} as const;
const contextos: ContextoUnidade[] = [];

async function estoque() {
  const e = await prepararEstoque();
  contextos.push(e.c);
  await e.lancar({
    tipo: "ENTRADA",
    quantidade: "2",
    posicaoDestinoId: e.a.id,
  });
  return e;
}

describe.skipIf(!temBanco)("Execução de programações", () => {
  afterEach(async () => {
    for (const c of contextos.splice(0)) await limpar(c);
  });

  it("gera um inventário automático em dez chamadas paralelas e avança ao futuro", async () => {
    const { c, item } = await estoque();
    const p = await criarProgramacao(c, entrada, inicio);
    const execucoes = await Promise.all(
      Array.from({ length: 10 }, () =>
        executarProgramacao(p.id, prevista, depois),
      ),
    );
    expect(execucoes.filter(Boolean)).toHaveLength(1);
    const inventarios = await prisma.inventario.findMany({
      where: { programacaoId: p.id },
      include: { linhas: true },
    });
    expect(inventarios).toHaveLength(1);
    expect(inventarios[0]).toMatchObject({
      automatico: true,
      programacaoId: p.id,
      empresaId: c.empresaId,
      unidadeId: c.unidadeId,
      criadoPorId: c.usuarioId,
      status: "EM_CONTAGEM",
      linhas: [{ itemId: item.id }],
    });
    expect(
      await prisma.programacaoExecucao.findMany({
        where: { programacaoId: p.id },
      }),
    ).toMatchObject([{ status: "CRIADO", inventarioId: inventarios[0].id }]);
    expect(
      await prisma.programacao.findUnique({ where: { id: p.id } }),
    ).toMatchObject({
      ultimaExecucaoEm: depois,
      proximaExecucao: new Date("2020-02-06T12:00:00Z"),
    });
  });

  it("pula conflito ou ausência de linhas e avança também nesses casos", async () => {
    const { c } = await estoque();
    const vazia = await criarContextoUnidade(c);
    const existente = await criarInventario(c, { escopo: "GERAL" });
    const p = await criarProgramacao(c, entrada, inicio);
    const v = await criarProgramacao(vazia, entrada, inicio);
    expect(await executarProgramacao(p.id, prevista, depois)).toMatchObject({
      status: "PULADO",
      inventarioId: null,
      mensagem: expect.stringContaining(existente.codigo),
    });
    expect(await executarProgramacao(v.id, prevista, depois)).toMatchObject({
      status: "PULADO",
      inventarioId: null,
      mensagem: expect.stringContaining("não tem linhas"),
    });
    for (const id of [p.id, v.id]) {
      expect(
        await prisma.inventario.count({ where: { programacaoId: id } }),
      ).toBe(0);
      expect(
        (
          await prisma.programacao.findUniqueOrThrow({ where: { id } })
        ).proximaExecucao!.getTime(),
      ).toBeGreaterThan(+depois);
    }
  });

  it("resolve alto valor na hora e mantém a data agendada da execução manual", async () => {
    const { c, item } = await estoque();
    const p = await criarProgramacao(
      c,
      { ...entrada, tipo: "ROTATIVO", escopo: "ITENS", usarAltoValor: true },
      inicio,
    );
    await prisma.item.update({
      where: { id: item.id },
      data: { altoValor: true },
    });
    const resultados = await Promise.all(
      Array.from({ length: 5 }, (_, n) =>
        executarAgora(c, p.id, new Date(+inicio + n)),
      ),
    );
    expect(new Set(resultados.map((r) => r?.id)).size).toBe(1);
    expect(resultados[0]).toMatchObject({ status: "CRIADO", manual: true });
    expect(
      await prisma.inventarioLinha.findMany({
        where: { inventarioId: resultados[0]!.inventarioId! },
      }),
    ).toMatchObject([{ itemId: item.id }]);
    expect(
      await prisma.programacao.findUnique({ where: { id: p.id } }),
    ).toMatchObject({ proximaExecucao: prevista });
    await alterarSituacaoProgramacao(c, p.id, "deletar", depois);
    expect(
      await prisma.programacaoExecucao.count({
        where: { programacaoId: p.id },
      }),
    ).toBe(1);
    expect(
      await prisma.inventario.count({ where: { programacaoId: p.id } }),
    ).toBe(1);
  });

  it("avança o cron se a execução manual cair no instante agendado", async () => {
    const { c } = await estoque();
    const p = await criarProgramacao(c, entrada, inicio);
    expect(await executarAgora(c, p.id, prevista)).toMatchObject({
      status: "CRIADO",
    });
    expect(await executarProgramacao(p.id, prevista, depois)).toBeNull();
    expect(
      await prisma.programacaoExecucao.count({
        where: { programacaoId: p.id },
      }),
    ).toBe(1);
    expect(
      await prisma.programacao.findUnique({ where: { id: p.id } }),
    ).toMatchObject({
      proximaExecucao: new Date("2020-02-06T12:00:00Z"),
    });
  });

  it("conclui ocorrência única e não processa pausadas ou deletadas", async () => {
    const { c } = await estoque();
    const unica = await criarProgramacao(
      c,
      { ...entrada, recorrencia: "UNICA" },
      inicio,
    );
    const pausada = await criarProgramacao(c, entrada, inicio);
    const deletada = await criarProgramacao(c, entrada, inicio);
    await alterarSituacaoProgramacao(c, pausada.id, "pausar", inicio);
    await alterarSituacaoProgramacao(c, deletada.id, "deletar", inicio);
    expect(await executarProgramacao(pausada.id, prevista, depois)).toBeNull();
    expect(await executarProgramacao(deletada.id, prevista, depois)).toBeNull();
    expect(await executarAgora(c, unica.id, inicio)).toMatchObject({
      status: "CRIADO",
      previstaPara: inicio,
    });
    expect(
      await prisma.programacao.findUnique({ where: { id: unica.id } }),
    ).toMatchObject({ ativa: false, proximaExecucao: null });
    await expect(
      alterarSituacaoProgramacao(c, unica.id, "ativar", inicio),
    ).rejects.toThrow(/nova data/);
  });

  it("processa empresas e unidades separadas mesmo quando uma geração falha", async () => {
    const a = await estoque();
    const b = await estoque();
    const outra = await criarContextoUnidade(b.c);
    const falha = await criarProgramacao(a.c, entrada, inicio);
    await prisma.inventario.create({
      data: {
        empresaId: a.c.empresaId,
        unidadeId: a.c.unidadeId,
        criadoPorId: a.c.usuarioId,
        codigo: "INV-0001",
        escopo: "GERAL",
        status: "CANCELADO",
      },
    });
    const sucesso = await criarProgramacao(b.c, entrada, inicio);
    const semLinhas = await criarProgramacao(outra, entrada, inicio);
    await executarVencidas(depois);
    expect(
      await prisma.programacaoExecucao.findUnique({
        where: {
          programacaoId_previstaPara: {
            programacaoId: falha.id,
            previstaPara: prevista,
          },
        },
      }),
    ).toMatchObject({
      status: "FALHOU",
      inventarioId: null,
      mensagem: "Não foi possível gerar o inventário.",
    });
    expect(
      await prisma.inventario.findMany({
        where: { programacaoId: sucesso.id },
      }),
    ).toMatchObject([{ empresaId: b.c.empresaId, unidadeId: b.c.unidadeId }]);
    expect(
      await prisma.inventario.count({
        where: { programacaoId: { in: [falha.id, semLinhas.id] } },
      }),
    ).toBe(0);
    expect(
      await prisma.empresa.findUnique({ where: { id: a.c.empresaId } }),
    ).toMatchObject({ proxInventario: 1 });
  });
});
