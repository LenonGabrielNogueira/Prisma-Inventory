import { describe, expect, it } from "vitest";
import { prisma } from "@/server/db";
import { criarInventario } from "@/server/services/inventarios";
import {
  carregarContagem,
  registrarContagem,
  registrarItemEncontrado,
} from "@/server/services/inventario-contagem";
import { aplicarAjuste } from "@/server/services/inventario-revisao";
import { _reconciliar } from "@/server/services/saldos";
import { limpar, temBanco } from "./apoio";
import { prepararEstoque } from "./apoio-estoque";
import { prepararInventario, revisarCom } from "./apoio-inventario";

describe.skipIf(!temBanco)("Concorrência de inventário", () => {
  it("aceita 30 contagens em linhas distintas e mantém só um registro por linha/rodada", async () => {
    const { c, a } = await prepararEstoque();
    try {
      const itens = Array.from({ length: 30 }, (_, i) => ({
        id: c.empresaId + "-paralelo-" + i,
        empresaId: c.empresaId,
        nome: "Artigo " + i,
        codigoInterno: "cnt-" + i,
      }));
      await prisma.item.createMany({ data: itens });
      await prisma.itemPosicao.createMany({
        data: itens.map((i) => ({
          empresaId: c.empresaId,
          unidadeId: c.unidadeId,
          itemId: i.id,
          posicaoId: a.id,
        })),
      });
      const inv = await criarInventario(c, { escopo: "GERAL" });
      const { linhas } = await carregarContagem(c, inv.id);
      await Promise.all(
        linhas.map((l) =>
          registrarContagem(c, inv.id, l.id, { rodada: 1, quantidade: "0" }),
        ),
      );
      await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          registrarContagem(c, inv.id, linhas[0].id, {
            rodada: 1,
            quantidade: String(i + 1),
          }),
        ),
      );
      await Promise.all(
        Array.from({ length: 8 }, () =>
          registrarItemEncontrado(c, inv.id, {
            rodada: 1,
            quantidade: "1",
            itemId: itens[0].id,
            posicaoId: null,
          }),
        ),
      );
      const placas = await prisma.inventarioContagem.groupBy({
        by: ["linhaId"],
        where: { empresaId: c.empresaId, rodada: 1 },
        _count: { _all: true },
      });
      expect(placas).toHaveLength(31);
      expect(placas.every((l) => l._count._all === 1)).toBe(true);
      expect(
        await prisma.inventarioLinha.count({
          where: { inventarioId: inv.id, posicaoId: null },
        }),
      ).toBe(1);
    } finally {
      await limpar(c);
    }
  }, 60000);

  it("serializa criações concorrentes para o mesmo par", async () => {
    const { c, lancar } = await prepararEstoque();
    try {
      await lancar({ tipo: "ENTRADA", quantidade: "1" });
      const r = await Promise.allSettled(
        Array.from({ length: 8 }, () =>
          criarInventario(c, { escopo: "GERAL" }),
        ),
      );
      expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
      expect(
        r
          .filter((x) => x.status === "rejected")
          .every((x) => x.reason.status === 409),
      ).toBe(true);
    } finally {
      await limpar(c);
    }
  }, 30000);

  it("aprovar a mesma linha em paralelo gera um único ajuste", async () => {
    const e = await prepararInventario();
    try {
      await revisarCom(e, "12");
      const r = await Promise.all(
        Array.from({ length: 10 }, () =>
          aplicarAjuste(e.c, e.inv.id, e.linha.id),
        ),
      );
      expect(r.every((ajuste) => ajuste.ok)).toBe(true);
      expect(new Set(r.map((ajuste) => ajuste.ok && ajuste.data)).size).toBe(1);
      expect(
        await prisma.movimentacao.count({ where: { inventarioId: e.inv.id } }),
      ).toBe(1);
      expect(await _reconciliar(e.c.empresaId)).toEqual([]);
    } finally {
      await limpar(e.c);
    }
  }, 30000);
});
