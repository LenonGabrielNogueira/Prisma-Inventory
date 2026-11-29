import { describe, expect, it } from "vitest";
import { prisma } from "@/server/db";
import { obterInventario } from "@/server/services/inventarios";
import {
  registrarContagem,
  registrarItemEncontrado,
} from "@/server/services/inventario-contagem";
import {
  encerrarRodada,
  resolverLinhaContagem,
} from "@/server/services/inventario-rodadas";
import { limpar, temBanco } from "./apoio";
import { prepararInventario } from "./apoio-inventario";

describe.skipIf(!temBanco)("Rodadas de inventário", () => {
  it("bloqueia pendências e confirma na primeira rodada se bate com o sistema", async () => {
    const { c, inv, linha } = await prepararInventario();
    try {
      await expect(encerrarRodada(c, inv.id, 1)).rejects.toThrow("1 linha");
      await registrarContagem(c, inv.id, linha.id, {
        rodada: 1,
        quantidade: "10",
      });
      await encerrarRodada(c, inv.id, 1);
      await encerrarRodada(c, inv.id, 1);
      expect(await obterInventario(c, inv.id)).toMatchObject({
        status: "EM_REVISAO",
        rodadaAtual: 1,
      });
      expect(
        await prisma.inventarioLinha.findUnique({ where: { id: linha.id } }),
      ).toMatchObject({
        status: "CONFIRMADA",
        ajusteStatus: "SEM_DIVERGENCIA",
      });
    } finally {
      await limpar(c);
    }
  }, 30000);

  it("reconta quando três valores diferem e confirma duas contagens iguais seguidas", async () => {
    const { c, inv, linha } = await prepararInventario();
    try {
      for (const [rodada, quantidade] of [
        [1, "7"],
        [2, "8"],
        [3, "6"],
      ] as const) {
        await registrarContagem(c, inv.id, linha.id, { rodada, quantidade });
        await Promise.all([
          encerrarRodada(c, inv.id, rodada),
          encerrarRodada(c, inv.id, rodada),
        ]);
        expect(await obterInventario(c, inv.id)).toMatchObject({
          status: "EM_CONTAGEM",
          rodadaAtual: rodada + 1,
        });
      }
      await registrarContagem(c, inv.id, linha.id, {
        rodada: 4,
        quantidade: "6",
      });
      await encerrarRodada(c, inv.id, 4);
      const final = await prisma.inventarioLinha.findUniqueOrThrow({
        where: { id: linha.id },
      });
      expect(final.status).toBe("CONFIRMADA");
      expect(final.divergencia?.toFixed()).toBe("-4");
      expect(await obterInventario(c, inv.id)).toMatchObject({
        status: "EM_REVISAO",
        rodadaAtual: 4,
      });
    } finally {
      await limpar(c);
    }
  }, 30000);

  it("força a última contagem e dispensa com justificativas", async () => {
    const { c, inv, linha, item } = await prepararInventario();
    try {
      const motivo = "Conferência física autorizada.";
      await expect(
        resolverLinhaContagem(c, inv.id, linha.id, 1, "confirmar", motivo),
      ).rejects.toThrow("contagem registrada");
      await registrarContagem(c, inv.id, linha.id, {
        rodada: 1,
        quantidade: "8",
      });
      await registrarItemEncontrado(c, inv.id, {
        rodada: 1,
        itemId: item.id,
        posicaoId: null,
        quantidade: "2",
      });
      await encerrarRodada(c, inv.id, 1);
      const extra = await prisma.inventarioLinha.findFirstOrThrow({
        where: { inventarioId: inv.id, posicaoId: null },
      });
      await expect(
        resolverLinhaContagem(c, inv.id, linha.id, 2, "confirmar", "curto"),
      ).rejects.toThrow();
      await expect(
        resolverLinhaContagem(c, inv.id, extra.id, 2, "dispensar", ""),
      ).rejects.toThrow();
      await resolverLinhaContagem(c, inv.id, linha.id, 2, "confirmar", motivo);
      await resolverLinhaContagem(c, inv.id, extra.id, 2, "dispensar", motivo);
      await encerrarRodada(c, inv.id, 2);
      expect(await obterInventario(c, inv.id)).toMatchObject({
        status: "EM_REVISAO",
      });
      const final = await prisma.inventarioLinha.findUniqueOrThrow({
        where: { id: linha.id },
      });
      expect(final.divergencia?.toFixed()).toBe("-2");
      expect(final.justificativa).toBe(motivo);
      expect(
        await prisma.inventarioLinha.findUnique({ where: { id: extra.id } }),
      ).toMatchObject({ status: "DISPENSADA", ajusteStatus: "IGNORADO" });
    } finally {
      await limpar(c);
    }
  }, 30000);
});
