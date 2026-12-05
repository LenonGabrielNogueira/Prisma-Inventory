import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { criarContextoUnidade, limpar, temBanco } from "./apoio";
import { prepararTransferencia } from "./apoio-transferencia";
import { prisma } from "@/server/db";
import { excluirItem } from "@/server/services/itens";
import { salvarUnidade } from "@/server/services/unidades";
import { excluirPosicao } from "@/server/services/posicoes";
import { removerAlocacao } from "@/server/services/alocacoes";
import { estornarMovimentacao } from "@/server/services/estornos";
import { saldoNaPosicao } from "@/server/services/saldos";
import {
  cancelarTransferencia,
  enviarTransferencia,
  obterTransferencia,
  receberTransferencia,
  resolverDivergenciaTransferencia,
} from "@/server/services/transferencias";

describe.skipIf(!temBanco)("transferências entre unidades", () => {
  let f: Awaited<ReturnType<typeof prepararTransferencia>>;
  const justificativa = "Conferência do transporte";
  beforeEach(async () => {
    f = await prepararTransferencia();
  });
  afterEach(async () => {
    if (f) await limpar(f.c);
  });

  it("agrupa posições repetidas e desfaz todo o envio se uma linha não tem saldo", async () => {
    await f.lancar({ tipo: "ENTRADA", quantidade: "5" });
    await f.lancar({
      tipo: "ENTRADA",
      quantidade: "3",
      posicaoDestinoId: f.a.id,
    });
    const i = f.item.id;
    const itens = [
      { itemId: i, quantidade: "1" },
      { itemId: i, quantidade: "2" },
      { itemId: i, quantidade: "4", posicaoOrigemId: f.a.id },
    ];
    await expect(f.enviar({ itens })).rejects.toThrow(
      new RegExp(`${f.a.codigo}.*${f.item.nome}.*3`),
    );
    const where = { empresaId: f.c.empresaId };
    expect(await prisma.transferencia.count({ where })).toBe(0);
    expect(await prisma.transferenciaItem.count({ where })).toBe(0);
    expect(
      await prisma.movimentacao.count({
        where: { ...where, transferenciaId: { not: null } },
      }),
    ).toBe(0);
    expect(await saldoNaPosicao(f.c, i, null)).toBe("5");
    expect(await saldoNaPosicao(f.c, i, f.a.id)).toBe("3");
    itens[2].quantidade = "3";
    const t = await f.enviar({ itens });
    expect(t.codigo).toBe("TRF-0001");
    expect(t.itens.map((l) => l.quantidadeEnviada.toFixed())).toEqual([
      "3",
      "3",
    ]);
    expect(t.movimentacoes.map((m) => m.tipo)).toEqual([
      "SAIDA_TRANSFERENCIA",
      "SAIDA_TRANSFERENCIA",
    ]);
    expect(await saldoNaPosicao(f.c, i, null)).toBe("2");
    expect(await saldoNaPosicao(f.c, i, f.a.id)).toBe("0");
  });

  it("recebe pelo papel de estoquista somente no destino e faz alocação", async () => {
    await f.lancar({ tipo: "ENTRADA", quantidade: "1" });
    const t = await f.enviar();
    const entrada = {
      id: t.id,
      itens: [
        {
          id: t.itens[0].id,
          quantidadeRecebida: "1",
          posicaoDestinoId: f.posicaoDestino.id,
        },
      ],
    };
    await expect(receberTransferencia(f.c, entrada)).rejects.toThrow(
      "Troque para",
    );
    await expect(
      receberTransferencia(f.destino, {
        ...entrada,
        itens: [{ ...entrada.itens[0], posicaoDestinoId: f.a.id }],
      }),
    ).rejects.toThrow("Posição");
    await expect(
      receberTransferencia(f.destino, {
        ...entrada,
        itens: [{ ...entrada.itens[0], quantidadeRecebida: "2" }],
      }),
    ).rejects.toThrow("excede");
    expect(
      (
        await receberTransferencia(
          { ...f.destino, papel: "ESTOQUISTA" },
          entrada,
        )
      ).status,
    ).toBe("RECEBIDA");
    expect(
      await saldoNaPosicao(f.destino, f.item.id, f.posicaoDestino.id),
    ).toBe("1");
    expect(
      await prisma.itemPosicao.count({
        where: {
          empresaId: f.c.empresaId,
          itemId: f.item.id,
          posicaoId: f.posicaoDestino.id,
        },
      }),
    ).toBe(1);
    await expect(receberTransferencia(f.destino, entrada)).rejects.toThrow(
      "em trânsito",
    );
    await expect(
      cancelarTransferencia(f.c, { id: t.id, justificativa }),
    ).rejects.toThrow("em trânsito");
    for (const m of (await obterTransferencia(f.c, t.id)).movimentacoes) {
      const contexto = m.unidadeId === f.c.unidadeId ? f.c : f.destino;
      await expect(
        estornarMovimentacao(contexto, {
          estornoDeId: m.id,
          chaveIdempotencia: randomUUID(),
          justificativa,
        }),
      ).rejects.toThrow("resolução de divergência");
    }
  });

  it("registra perda justificada e devolve à origem, usando sem posição se a posição foi excluída", async () => {
    await f.lancar({ tipo: "ENTRADA", quantidade: "3" });
    await f.lancar({
      tipo: "ENTRADA",
      quantidade: "4",
      posicaoDestinoId: f.a.id,
    });
    const t = await f.enviar({
      itens: [
        { itemId: f.item.id, quantidade: "3" },
        { itemId: f.item.id, quantidade: "4", posicaoOrigemId: f.a.id },
      ],
    });
    const r = await receberTransferencia(f.destino, {
      id: t.id,
      itens: [
        { id: t.itens[0].id, quantidadeRecebida: "1" },
        { id: t.itens[1].id, quantidadeRecebida: "0" },
      ],
    });
    expect(r.status).toBe("COM_DIVERGENCIA");
    const alocacao = await prisma.itemPosicao.findFirstOrThrow({
      where: {
        empresaId: f.c.empresaId,
        unidadeId: f.c.unidadeId,
        itemId: f.item.id,
        posicaoId: f.a.id,
      },
    });
    await removerAlocacao(f.c, alocacao.id);
    await excluirPosicao(f.c, f.a.id);
    const dados = {
      id: t.id,
      itens: [
        { id: t.itens[0].id, tipo: "PERDA", justificativa },
        { id: t.itens[1].id, tipo: "DEVOLUCAO" },
      ],
    };
    await expect(
      resolverDivergenciaTransferencia(
        { ...f.destino, papel: "ESTOQUISTA" },
        dados,
      ),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      resolverDivergenciaTransferencia(f.destino, {
        ...dados,
        itens: [{ ...dados.itens[0], justificativa: "curta" }, dados.itens[1]],
      }),
    ).rejects.toThrow("10 caracteres");
    expect(
      (await resolverDivergenciaTransferencia(f.destino, dados)).status,
    ).toBe("RECEBIDA");
    await expect(
      resolverDivergenciaTransferencia(f.destino, dados),
    ).rejects.toThrow("pendentes");
    const final = await obterTransferencia(f.c, t.id);
    expect(final.itens[0].quantidadePerdida.toFixed()).toBe("2");
    expect(final.itens[1].quantidadeDevolvida.toFixed()).toBe("4");
    expect(final.movimentacoes).toHaveLength(4);
    expect(await saldoNaPosicao(f.c, f.item.id, null)).toBe("4");
    expect(await saldoNaPosicao(f.destino, f.item.id, null)).toBe("1");
  });

  it("bloqueia exclusão, desativação e cancelamento sem permissão enquanto há trânsito", async () => {
    await f.lancar({ tipo: "ENTRADA", quantidade: "1" });
    const t = await f.enviar();
    const unidade = { nome: "Inativa", ativa: false };
    await expect(excluirItem(f.c, f.item.id)).rejects.toThrow("em trânsito");
    for (const id of [f.c.unidadeId, f.destino.unidadeId])
      await expect(salvarUnidade(f.c, unidade, id)).rejects.toThrow(
        "em trânsito",
      );
    await expect(
      cancelarTransferencia(
        { ...f.c, papel: "ESTOQUISTA" },
        { id: t.id, justificativa },
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(
      (await cancelarTransferencia(f.c, { id: t.id, justificativa })).status,
    ).toBe("CANCELADA");
    expect(await saldoNaPosicao(f.c, f.item.id, null)).toBe("1");
    await expect(
      cancelarTransferencia(f.c, { id: t.id, justificativa }),
    ).rejects.toThrow("em trânsito");
    await expect(
      salvarUnidade(f.c, unidade, f.destino.unidadeId),
    ).resolves.toBeUndefined();
  });

  it("rejeita mesma unidade, origem incorreta e destino de outra empresa", async () => {
    const outra = await criarContextoUnidade();
    try {
      await expect(
        f.enviar({ unidadeDestinoId: f.c.unidadeId }),
      ).rejects.toThrow("diferente");
      await expect(
        f.enviar({ unidadeOrigemId: f.destino.unidadeId }),
      ).rejects.toThrow("unidade de origem");
      await expect(
        f.enviar({ unidadeDestinoId: outra.unidadeId }),
      ).rejects.toMatchObject({ status: 404 });
      await expect(
        enviarTransferencia(
          f.c,
          f.dadosEnvio({
            unidadeDestinoId: f.destino.unidadeId,
            itens: [{ itemId: f.item.id, quantidade: "1.5" }],
          }),
        ),
      ).rejects.toThrow("inteira");
    } finally {
      await limpar(outra);
    }
  });

  it("aplica os CHECKs e a unicidade da posição nula no PostgreSQL", async () => {
    await f.lancar({ tipo: "ENTRADA", quantidade: "1" });
    const t = await f.enviar();
    const linha = t.itens[0];
    await expect(
      prisma.transferencia.update({
        where: { id: t.id },
        data: { unidadeDestinoId: f.c.unidadeId },
      }),
    ).rejects.toThrow();
    for (const status of ["RECEBIDA", "COM_DIVERGENCIA", "CANCELADA"] as const)
      await expect(
        prisma.transferencia.update({ where: { id: t.id }, data: { status } }),
      ).rejects.toThrow();
    for (const data of [
      { quantidadeEnviada: 0 },
      { quantidadeRecebida: -1 },
      { quantidadePerdida: -1 },
      { quantidadeDevolvida: -1 },
      { quantidadeRecebida: 1, quantidadePerdida: 1 },
    ])
      await expect(
        prisma.transferenciaItem.update({ where: { id: linha.id }, data }),
      ).rejects.toThrow();
    await expect(
      prisma.transferenciaItem.create({
        data: {
          empresaId: f.c.empresaId,
          transferenciaId: t.id,
          itemId: f.item.id,
          quantidadeEnviada: 1,
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
    await expect(
      prisma.movimentacao.update({
        where: { id: t.movimentacoes[0].id },
        data: { transferenciaId: null },
      }),
    ).rejects.toThrow();
  });
});
