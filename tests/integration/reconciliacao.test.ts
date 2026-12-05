import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { limpar, temBanco } from "./apoio";
import { prepararEstoque } from "./apoio-estoque";
import { estornarMovimentacao } from "@/server/services/estornos";
import { listarMotivosQuebra } from "@/server/services/motivos-quebra";
import { _reconciliar } from "@/server/services/saldos";
import { Prisma } from "@prisma/client";
import { prepararTransferencia } from "./apoio-transferencia";
import { estoqueEntreUnidades } from "@/server/services/estoque-unidades";
import {
  cancelarTransferencia,
  obterTransferencia,
  receberTransferencia,
  resolverDivergenciaTransferencia,
} from "@/server/services/transferencias";

it.skipIf(!temBanco)(
  "reconcilia a sequência mista com falhas e estornos",
  async () => {
    const { a, b, c, lancar } = await prepararEstoque();
    try {
      await lancar({ tipo: "ENTRADA", quantidade: "10" });
      const t = await lancar({
        tipo: "TRANSFERENCIA",
        quantidade: "5",
        posicaoDestinoId: a.id,
      });
      const [motivo] = await listarMotivosQuebra(c);
      const q = await lancar({
        tipo: "QUEBRA",
        quantidade: "2",
        posicaoOrigemId: a.id,
        motivoQuebraId: motivo.id,
      });
      await expect(
        lancar({
          tipo: "TRANSFERENCIA",
          quantidade: "10",
          posicaoOrigemId: a.id,
          posicaoDestinoId: b.id,
        }),
      ).rejects.toThrow();
      for (const m of [q, t])
        await estornarMovimentacao(c, {
          estornoDeId: m.id,
          chaveIdempotencia: randomUUID(),
          justificativa: "Correção autorizada",
        });
      await lancar({
        tipo: "AJUSTE_NEGATIVO",
        quantidade: "1",
        justificativa: "Ajuste autorizado",
      });
      await lancar({
        tipo: "AJUSTE_POSITIVO",
        quantidade: "2",
        posicaoDestinoId: b.id,
        justificativa: "Ajuste autorizado",
      });
      expect(await _reconciliar(c.empresaId)).toEqual([]);
    } finally {
      await limpar(c);
    }
  },
);

it.skipIf(!temBanco)(
  "conserva saldo, trânsito e perdas após operações entre unidades",
  async () => {
    const f = await prepararTransferencia();
    try {
      await f.lancar({ tipo: "ENTRADA", quantidade: "20" });
      const enviar = (quantidade: string) =>
        f.enviar({ itens: [{ itemId: f.item.id, quantidade }] });
      const receber = (
        t: Awaited<ReturnType<typeof enviar>>,
        quantidadeRecebida: string,
      ) =>
        receberTransferencia(f.destino, {
          id: t.id,
          itens: [{ id: t.itens[0].id, quantidadeRecebida }],
        });
      await receber(await enviar("3"), "3");
      const perda = await enviar("6");
      await receber(perda, "2");
      await resolverDivergenciaTransferencia(f.destino, {
        id: perda.id,
        itens: [
          {
            id: perda.itens[0].id,
            tipo: "PERDA",
            justificativa: "Dano confirmado na conferência",
          },
        ],
      });
      const devolucao = await enviar("4");
      await receber(devolucao, "1");
      await resolverDivergenciaTransferencia(f.c, {
        id: devolucao.id,
        itens: [{ id: devolucao.itens[0].id, tipo: "DEVOLUCAO" }],
      });
      await cancelarTransferencia(f.c, {
        id: (await enviar("2")).id,
        justificativa: "Despacho cancelado",
      });
      const divergente = await enviar("2");
      await receber(divergente, "1");
      await enviar("1");
      const estoques = await estoqueEntreUnidades(f.c, f.item.id);
      const total = estoques.reduce(
        (soma, u) => soma.plus(u.total).plus(u.emTransito),
        new Prisma.Decimal(0),
      );
      const perdas = (await obterTransferencia(f.c, perda.id)).itens[0]
        .quantidadePerdida;
      expect(total.plus(perdas).toFixed()).toBe("20");
      expect(estoques.find((u) => u.id === f.destino.unidadeId)).toMatchObject({
        total: "7",
        emTransito: "2",
      });
      expect(await _reconciliar(f.c.empresaId)).toEqual([]);
    } finally {
      await limpar(f.c);
    }
  },
  30000,
);
