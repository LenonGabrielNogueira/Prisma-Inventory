import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "@/server/db";
import {
  cancelarInventario,
  criarInventario,
  listarInventarios,
  preverInventario,
} from "@/server/services/inventarios";
import { alocarItem } from "@/server/services/alocacoes";
import { registrarItemEncontrado } from "@/server/services/inventario-contagem";
import { registrarMovimentacao } from "@/server/services/movimentacoes";
import { criarContextoUnidade, limpar, temBanco } from "./apoio";
import { prepararEstoque } from "./apoio-estoque";

describe.skipIf(!temBanco)("Geração de inventários", () => {
  it("gera união de saldos e alocações, respeita categoria, seção, unidade e soft delete", async () => {
    const e = await prepararEstoque();
    const { c, a, b, item, lancar } = e;
    const motivo = "Inventário de teste encerrado.";
    try {
      const cat = await prisma.categoria.create({
        data: { empresaId: c.empresaId, nome: "Seleção" },
      });
      await prisma.item.update({
        where: { id: item.id },
        data: { categoriaId: cat.id },
      });
      await lancar({ tipo: "ENTRADA", quantidade: "4" });
      await lancar({
        tipo: "ENTRADA",
        quantidade: "7",
        posicaoDestinoId: a.id,
      });
      await alocarItem(c, { itemId: item.id, posicaoId: b.id });
      for (const [codigo, ativo, deletadoEm] of [
        ["2", true, null],
        ["3", false, null],
        ["4", true, new Date()],
      ] as const) {
        const extra = await prisma.item.create({
          data: {
            empresaId: c.empresaId,
            nome: codigo,
            codigoInterno: codigo,
            ativo,
            categoriaId: codigo === "2" ? null : cat.id,
          },
        });
        await registrarMovimentacao(c, {
          itemId: extra.id,
          tipo: "ENTRADA",
          quantidade: "1",
          chaveIdempotencia: randomUUID(),
        });
        if (deletadoEm)
          await prisma.item.update({
            where: { id: extra.id },
            data: { deletadoEm },
          });
      }
      const secao = await prisma.secao.findFirstOrThrow({
        where: { empresaId: c.empresaId },
      });
      const casos = [
        [{ escopo: "GERAL" } as const, 4],
        [{ escopo: "CATEGORIA", categoriaId: cat.id } as const, 3],
        [{ escopo: "SECAO", secaoId: secao.id } as const, 2],
      ] as const;
      for (const [dados, n] of casos) {
        expect(await preverInventario(c, dados)).toBe(n);
        const inv = await criarInventario(c, dados);
        const linhas = await prisma.inventarioLinha.findMany({
          where: { inventarioId: inv.id },
        });
        expect(linhas).toHaveLength(n);
        expect(linhas.some((l) => l.posicaoId === null)).toBe(
          dados.escopo !== "SECAO",
        );
        expect(
          linhas.filter((l) => l.itemId === item.id && l.posicaoId === a.id),
        ).toHaveLength(1);
        expect(linhas.some((l) => l.posicaoId === b.id)).toBe(true);
        if (dados.escopo === "SECAO")
          await expect(
            registrarItemEncontrado(c, inv.id, {
              itemId: item.id,
              posicaoId: null,
              rodada: 1,
              quantidade: "2",
            }),
          ).rejects.toMatchObject({ status: 404 });
        await expect(criarInventario(c, dados)).rejects.toThrow(inv.codigo);
        await expect(cancelarInventario(c, inv.id, "")).rejects.toThrow();
        await cancelarInventario(c, inv.id, motivo);
      }
      expect((await listarInventarios(c, "CANCELADO")).total).toBe(3);
      expect(
        (await e.saldos()).map((s) => s.quantidade.toFixed()).sort(),
      ).toEqual(["1", "1", "1", "4", "7"]);
      const outra = await criarContextoUnidade(c);
      await expect(criarInventario(outra, { escopo: "GERAL" })).rejects.toThrow(
        "não tem linhas",
      );
      await expect(
        criarInventario(outra, { escopo: "SECAO", secaoId: secao.id }),
      ).rejects.toMatchObject({ status: 404 });
    } finally {
      await limpar(c);
    }
  }, 30000);

  it("impõe escopo, unicidade para posição nula e integridade das quantidades e ajustes no banco", async () => {
    const { c, item, lancar } = await prepararEstoque();
    try {
      await lancar({ tipo: "ENTRADA", quantidade: "1" });
      const inv = await criarInventario(c, { escopo: "GERAL" });
      const linha = await prisma.inventarioLinha.findFirstOrThrow({
        where: { inventarioId: inv.id },
      });
      await expect(
        prisma.inventario.update({
          where: { id: inv.id },
          data: { escopo: "CATEGORIA" },
        }),
      ).rejects.toThrow();
      await expect(
        prisma.inventarioLinha.create({
          data: {
            empresaId: c.empresaId,
            inventarioId: inv.id,
            itemId: item.id,
          },
        }),
      ).rejects.toMatchObject({ code: "P2002" });
      await expect(
        prisma.inventarioLinha.update({
          where: { id: linha.id },
          data: { ajusteStatus: "APLICADO" },
        }),
      ).rejects.toThrow();
      for (const [quantidade, saldoSistema] of [
        [-1, 1],
        [1, -1],
      ])
        await expect(
          prisma.inventarioContagem.create({
            data: {
              empresaId: c.empresaId,
              linhaId: linha.id,
              rodada: 1,
              usuarioId: c.usuarioId,
              quantidade,
              saldoSistema,
            },
          }),
        ).rejects.toThrow();
    } finally {
      await limpar(c);
    }
  }, 30000);

  it("não cria inventário acima de 5.000 pares", async () => {
    const { c, a } = await prepararEstoque();
    try {
      const itens = Array.from({ length: 5001 }, (_, i) => ({
        id: "limite-" + c.empresaId + "-" + i,
        empresaId: c.empresaId,
        nome: "Item " + i,
        codigoInterno: "limite-" + i,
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
      await expect(criarInventario(c, { escopo: "GERAL" })).rejects.toThrow(
        "escopo menor",
      );
      expect((await listarInventarios(c)).total).toBe(0);
    } finally {
      await limpar(c);
    }
  }, 60000);

  it("numera 20 criações paralelas sem duplicar ou saltar códigos", async () => {
    const { c, a } = await prepararEstoque();
    try {
      const categorias = await Promise.all(
        Array.from({ length: 20 }, async (_, i) => {
          const cat = await prisma.categoria.create({
            data: { empresaId: c.empresaId, nome: "Categoria " + i },
          });
          await prisma.item.create({
            data: {
              empresaId: c.empresaId,
              nome: "Item " + i,
              codigoInterno: "seq-" + i,
              categoriaId: cat.id,
              posicoes: {
                create: {
                  empresaId: c.empresaId,
                  unidadeId: c.unidadeId,
                  posicaoId: a.id,
                },
              },
            },
          });
          return cat;
        }),
      );
      const inv = await Promise.all(
        categorias.map((cat) =>
          criarInventario(c, { escopo: "CATEGORIA", categoriaId: cat.id }),
        ),
      );
      expect(inv.map((i) => i.codigo).sort()).toEqual(
        Array.from(
          { length: 20 },
          (_, i) => "INV-" + String(i + 1).padStart(4, "0"),
        ),
      );
    } finally {
      await limpar(c);
    }
  }, 60000);
});
