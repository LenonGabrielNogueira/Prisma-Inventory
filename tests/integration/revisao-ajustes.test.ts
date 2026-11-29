import { describe, expect, it } from "vitest";
import { prisma } from "@/server/db";
import {
  cancelarInventario,
  obterInventario,
} from "@/server/services/inventarios";
import {
  registrarContagem,
  registrarItemEncontrado,
} from "@/server/services/inventario-contagem";
import { encerrarRodada } from "@/server/services/inventario-rodadas";
import {
  aplicarAjuste,
  aplicarTodosAjustes,
  concluirInventario,
  ignorarAjuste,
} from "@/server/services/inventario-revisao";
import { obterRevisaoInventario } from "@/server/services/inventario-relatorio";
import { listarMovimentacoes } from "@/server/services/movimentacoes";
import { _reconciliar, saldoNaPosicao } from "@/server/services/saldos";
import { prepararInventario, revisarCom } from "./apoio-inventario";
import { limpar, temBanco } from "./apoio";

describe.skipIf(!temBanco)("Ajustes de inventário", () => {
  it("aplica o delta de referência, preserva o movimento posterior e vincula o ajuste", async () => {
    const e = await prepararInventario();
    const { c, inv, linha, item, a } = e;
    try {
      await prisma.item.update({
        where: { id: item.id },
        data: { valorUnitario: "2.50" },
      });
      await revisarCom(e, "7");
      await expect(concluirInventario(c, inv.id)).rejects.toThrow("Resolva 1");
      expect(
        (await obterRevisaoInventario(c, inv.id)).linhas[0].movimentadoDepois,
      ).toBe(false);
      await e.lancar({
        tipo: "ENTRADA",
        quantidade: "5",
        posicaoDestinoId: a.id,
      });
      const revisao = await obterRevisaoInventario(c, inv.id);
      expect(revisao.linhas[0]).toMatchObject({
        esperado: "10",
        contado: "7",
        divergencia: "-3",
        valor: "-7.5",
        movimentadoDepois: true,
      });
      expect(revisao.metricas).toMatchObject({
        total: 1,
        comDivergencia: 1,
        negativas: "-3",
        valorNegativo: "-7.5",
        rodadas: 2,
      });

      const leitor = { ...c, papel: "ESTOQUISTA" as const };
      await expect(
        obterRevisaoInventario(leitor, inv.id),
      ).rejects.toMatchObject({ status: 403 });
      await expect(
        aplicarAjuste(leitor, inv.id, linha.id),
      ).rejects.toMatchObject({ status: 403 });
      const ajuste = await aplicarAjuste(c, inv.id, linha.id);
      expect(ajuste.ok).toBe(true);
      expect(await aplicarAjuste(c, inv.id, linha.id)).toEqual(ajuste);
      expect(await saldoNaPosicao(c, item.id, a.id)).toBe("12");
      const historico = await listarMovimentacoes(c, { inventarioId: inv.id });
      expect(historico.total).toBe(1);
      expect(historico.movimentacoes[0]).toMatchObject({
        inventario: inv,
        tipo: "AJUSTE_NEGATIVO",
        referencia: inv.codigo,
        chaveIdempotencia: "inventario:" + linha.id,
        posicaoOrigemId: a.id,
      });
      expect(historico.movimentacoes[0].quantidade.toFixed()).toBe("3");
      await expect(
        cancelarInventario(c, inv.id, "Motivo de teste suficiente."),
      ).rejects.toThrow("ajuste aplicado");
      await concluirInventario(c, inv.id);
      expect(await obterInventario(c, inv.id)).toMatchObject({
        status: "CONCLUIDO",
        concluidoEm: expect.any(Date),
      });
      expect(await _reconciliar(c.empresaId)).toEqual([]);
    } finally {
      await limpar(c);
    }
  }, 30000);

  it("lote continua após saldo insuficiente, cria alocação positiva e permite ignorar com motivo", async () => {
    const e = await prepararInventario();
    const { c, inv, linha, item, a, b } = e;
    try {
      for (const rodada of [1, 2]) {
        await registrarContagem(c, inv.id, linha.id, {
          rodada,
          quantidade: "1",
        });
        await registrarItemEncontrado(c, inv.id, {
          rodada,
          quantidade: "4",
          itemId: item.id,
          posicaoId: b.id,
        });
        await encerrarRodada(c, inv.id, rodada);
      }
      await e.lancar({ tipo: "SAIDA", quantidade: "5", posicaoOrigemId: a.id });
      expect(await aplicarAjuste(c, inv.id, linha.id)).toMatchObject({
        ok: false,
        erro: expect.stringContaining("Saldo insuficiente"),
      });
      const lote = await aplicarTodosAjustes(c, inv.id);
      expect(lote).toMatchObject({
        sucessos: 1,
        falhas: [{ linhaId: linha.id }],
      });
      expect(
        await prisma.inventarioLinha.findUnique({ where: { id: linha.id } }),
      ).toMatchObject({
        ajusteStatus: "NAO_AVALIADO",
        erroAjuste: expect.stringContaining("Saldo insuficiente"),
        movimentacaoId: null,
      });
      expect(await saldoNaPosicao(c, item.id, a.id)).toBe("5");
      expect(await saldoNaPosicao(c, item.id, b.id)).toBe("4");
      expect(
        await prisma.itemPosicao.count({
          where: { itemId: item.id, posicaoId: b.id },
        }),
      ).toBe(1);
      const revisao = await obterRevisaoInventario(c, inv.id);
      expect(
        revisao.linhas.find((l) => l.posicao?.codigo === b.codigo)
          ?.movimentadoDepois,
      ).toBe(false);
      await expect(ignorarAjuste(c, inv.id, linha.id, "")).rejects.toThrow();
      await expect(concluirInventario(c, inv.id)).rejects.toThrow("ajuste");
      await ignorarAjuste(
        c,
        inv.id,
        linha.id,
        "Ajuste rejeitado após conferência.",
      );
      await concluirInventario(c, inv.id);
      expect(await _reconciliar(c.empresaId)).toEqual([]);
    } finally {
      await limpar(c);
    }
  }, 30000);
});
