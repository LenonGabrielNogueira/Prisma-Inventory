import { criarContextoUnidade, limpar, temBanco } from "./apoio";
import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/server/db";
import { criarInventario } from "@/server/services/inventarios";
import { ultimasContagens } from "@/server/services/itens";
import { registrarContagem } from "@/server/services/inventario-contagem";
import { encerrarRodada } from "@/server/services/inventario-rodadas";
import {
  alterarSituacaoProgramacao,
  atualizarProgramacao,
  criarProgramacao,
  listarProgramacoes,
  obterProgramacao,
} from "@/server/services/programacoes";
import { executarAgora } from "@/server/services/programacoes-execucao";
import type { ContextoUnidade } from "@/types";
import { prepararEstoque } from "./apoio-estoque";

const agora = new Date("2030-01-01T12:00:00Z");
const data = new Date("2030-01-02T12:00:00Z");
const entrada = {
  nome: "Semanal",
  tipo: "PROGRAMADO",
  escopo: "GERAL",
  recorrencia: "SEMANAL",
  proximaExecucao: data,
} as const;
const rotativo = {
  ...entrada,
  nome: "Rotativo",
  tipo: "ROTATIVO",
  escopo: "ITENS",
} as const;
const contextos: ContextoUnidade[] = [];

describe.skipIf(!temBanco)("Programações", () => {
  afterEach(async () => {
    for (const c of contextos.splice(0)) await limpar(c);
  });

  it("cria, lista, edita, pausa, reativa e exclui por soft delete", async () => {
    const c = await criarContextoUnidade();
    contextos.push(c);
    const p = await criarProgramacao(c, entrada, agora);
    expect(
      (await listarProgramacoes(c, "PROGRAMADO")).map((x) => x.id),
    ).toEqual([p.id]);
    await atualizarProgramacao(c, p.id, { ...entrada, nome: "Editada" }, agora);
    expect(await obterProgramacao(c, p.id)).toMatchObject({
      nome: "Editada",
      unidadeId: c.unidadeId,
    });
    expect(
      await alterarSituacaoProgramacao(c, p.id, "pausar", agora),
    ).toMatchObject({ ativa: false });
    const retomada = new Date("2030-01-17T12:00:00Z");
    expect(
      await alterarSituacaoProgramacao(c, p.id, "ativar", retomada),
    ).toMatchObject({
      ativa: true,
      proximaExecucao: new Date("2030-01-23T12:00:00Z"),
    });
    await alterarSituacaoProgramacao(c, p.id, "deletar", agora);
    expect(await listarProgramacoes(c)).toEqual([]);
    await expect(obterProgramacao(c, p.id)).rejects.toMatchObject({
      status: 404,
    });
    expect(
      await prisma.programacao.findUnique({ where: { id: p.id } }),
    ).toMatchObject({ deletadoEm: agora, ativa: false });
  });

  it("valida escopo fixo, unidade, vínculos e permissões", async () => {
    const e = await prepararEstoque();
    const c = e.c;
    contextos.push(c);
    const outra = await criarContextoUnidade(c);
    await e.lancar({
      tipo: "ENTRADA",
      quantidade: "2",
      posicaoDestinoId: e.a.id,
    });
    await expect(criarProgramacao(c, rotativo, agora)).rejects.toThrow(
      /Selecione itens/,
    );
    await expect(
      criarProgramacao(outra, { ...rotativo, itemIds: [e.item.id] }, agora),
    ).rejects.toMatchObject({ status: 404 });
    const p = await criarProgramacao(
      c,
      { ...rotativo, itemIds: [e.item.id] },
      agora,
    );
    expect(
      (await obterProgramacao(c, p.id)).itens.map((i) => i.itemId),
    ).toEqual([e.item.id]);
    await expect(atualizarProgramacao(c, p.id, entrada, agora)).rejects.toThrow(
      /fixos/,
    );
    await atualizarProgramacao(
      c,
      p.id,
      { ...rotativo, itemIds: [e.item.id], usarAltoValor: true },
      agora,
    );
    expect(await obterProgramacao(c, p.id)).toMatchObject({
      usarAltoValor: true,
      itens: [],
    });
    await expect(criarProgramacao(c, entrada, data)).rejects.toThrow(/futuro/);
    const visualizador = { ...c, papel: "ESTOQUISTA" } as const;
    await expect(
      criarProgramacao(visualizador, entrada, agora),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      atualizarProgramacao(visualizador, p.id, rotativo, agora),
    ).rejects.toMatchObject({ status: 403 });
    for (const acao of ["deletar", "pausar", "ativar"] as const)
      await expect(
        alterarSituacaoProgramacao(visualizador, p.id, acao),
      ).rejects.toMatchObject({ status: 403 });
    await expect(executarAgora(visualizador, p.id)).rejects.toMatchObject({
      status: 403,
    });
    expect(await obterProgramacao(visualizador, p.id)).toMatchObject({
      id: p.id,
    });
    await alterarSituacaoProgramacao(c, p.id, "deletar");
    expect(await listarProgramacoes(c, "ROTATIVO")).toEqual([]);
  });

  it("impõe os CHECKs no banco", async () => {
    const c = await criarContextoUnidade();
    contextos.push(c);
    const { usuarioId, papel, ...unidade } = c;
    const base = { ...entrada, ...unidade, criadoPorId: usuarioId };
    for (const invalida of [
      { tipo: "ROTATIVO", escopo: "ITENS", recorrencia: "UNICA" },
      { escopo: "ITENS" },
      { proximaExecucao: null },
      { escopo: "CATEGORIA" },
      { usarAltoValor: true },
    ] as const)
      await expect(
        prisma.programacao.create({ data: { ...base, ...invalida } }),
      ).rejects.toThrow(/check constraint/i);
  });

  it("cria inventário manual por itens e registra data e divergência na unidade", async () => {
    const e = await prepararEstoque();
    contextos.push(e.c);
    const outra = await criarContextoUnidade(e.c);
    const segundo = await prisma.item.create({
      data: {
        empresaId: e.c.empresaId,
        nome: "Outro item",
        codigoInterno: "000002",
      },
    });
    await e.lancar({
      tipo: "ENTRADA",
      quantidade: "2",
      posicaoDestinoId: e.a.id,
    });
    await prisma.saldo.create({
      data: {
        empresaId: e.c.empresaId,
        unidadeId: e.c.unidadeId,
        itemId: segundo.id,
        quantidade: 3,
      },
    });
    const i = await criarInventario(e.c, {
      escopo: "ITENS",
      itemIds: [e.item.id],
    });
    const linhas = await prisma.inventarioLinha.findMany({
      where: { inventarioId: i.id },
    });
    expect(linhas.map((l) => l.itemId)).toEqual([e.item.id]);
    await registrarContagem(e.c, i.id, linhas[0].id, {
      rodada: 1,
      quantidade: "2",
    });
    await encerrarRodada(e.c, i.id, 1);
    expect((await ultimasContagens(e.c, [e.item.id])).get(e.item.id)).toEqual({
      confirmadaEm: expect.any(Date),
      divergencia: "0.000",
    });
    expect((await ultimasContagens(outra, [e.item.id])).size).toBe(0);
    await expect(
      ultimasContagens({ ...e.c, papel: "ESTOQUISTA" }, [e.item.id]),
    ).rejects.toMatchObject({ status: 403 });
  });
});
