import { expect, it } from "vitest";
import { criarContextoUnidade, limpar, temBanco } from "./apoio";
import { prepararTransferencia } from "./apoio-transferencia";
import { estoqueEntreUnidades } from "@/server/services/estoque-unidades";
import { buscar } from "@/server/services/busca";
import { receberTransferencia } from "@/server/services/transferencias";
import { salvarUnidade } from "@/server/services/unidades";

it.skipIf(!temBanco)(
  "consulta somente unidades ativas do tenant e distingue saldo de trânsito",
  async () => {
    const f = await prepararTransferencia();
    const outra = await criarContextoUnidade();
    try {
      const fechada = await criarContextoUnidade(f.c);
      await salvarUnidade(
        f.c,
        { nome: "Fechada", ativa: false },
        fechada.unidadeId,
      );
      await f.lancar({
        tipo: "ENTRADA",
        quantidade: "10",
        posicaoDestinoId: f.a.id,
      });
      const t = await f.enviar({
        itens: [
          { itemId: f.item.id, quantidade: "5", posicaoOrigemId: f.a.id },
        ],
      });
      const ler = async () =>
        new Map(
          (await estoqueEntreUnidades(f.c, f.item.id)).map((u) => [u.id, u]),
        );
      const antes = await ler();
      expect(antes.size).toBe(2);
      expect(antes.get(f.c.unidadeId)).toMatchObject({
        total: "5",
        emTransito: "0",
        posicoes: [{ codigo: f.a.codigo, quantidade: "5" }],
      });
      expect(antes.get(f.destino.unidadeId)).toMatchObject({
        total: "0",
        emTransito: "5",
      });
      await receberTransferencia(f.destino, {
        id: t.id,
        itens: [
          {
            id: t.itens[0].id,
            quantidadeRecebida: "2",
            posicaoDestinoId: f.posicaoDestino.id,
          },
        ],
      });
      expect((await ler()).get(f.destino.unidadeId)).toMatchObject({
        total: "2",
        emTransito: "3",
      });
      expect((await buscar(f.c, f.item.nome, false, f.c))[0]).toMatchObject({
        saldo: "5",
        saldoOutrasUnidades: "2",
        emTransito: "3",
      });
      await expect(
        estoqueEntreUnidades(outra, f.item.id),
      ).rejects.toMatchObject({ status: 404 });
    } finally {
      await limpar(f.c);
      await limpar(outra);
    }
  },
);
