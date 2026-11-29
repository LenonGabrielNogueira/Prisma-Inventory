import { describe, expect, it } from "vitest";
import { prisma } from "@/server/db";
import {
  buscarItensContagem,
  carregarContagem,
  carregarPainelInventario,
  dadosFolhaContagem,
  lerPosicaoContagem,
  listarPosicoesContagem,
  registrarContagem,
  registrarItemEncontrado,
} from "@/server/services/inventario-contagem";
import { encerrarRodada } from "@/server/services/inventario-rodadas";
import { alterarQr } from "@/server/services/qrcodes";
import { criarContextoUnidade, limpar, temBanco } from "./apoio";
import { prepararInventario } from "./apoio-inventario";

function verificarCegueira(dados: unknown) {
  const vistoriar = (valor: unknown) => {
    if (!valor || typeof valor !== "object") return;
    for (const [chave, dado] of Object.entries(valor)) {
      expect(chave).not.toMatch(
        /saldo|referencia|divergencia|esperado|valorUnitario/i,
      );
      vistoriar(dado);
    }
  };
  vistoriar(JSON.parse(JSON.stringify(dados)));
}

describe.skipIf(!temBanco)("Contagem cega", () => {
  it("expõe apenas a própria quantidade na rodada atual e mantém a folha cega", async () => {
    const e = await prepararInventario();
    const { c, inv, linha } = e;
    try {
      const outro = await prisma.usuario.create({
        data: { empresaId: c.empresaId, clerkId: "outro", papel: "ESTOQUISTA" },
      });
      const leitor = { ...c, usuarioId: outro.id, papel: outro.papel };
      const qr = await alterarQr(c, "POSICAO", e.a.id, "gerar");
      const dados = await Promise.all([
        carregarContagem(leitor, inv.id),
        carregarPainelInventario(leitor, inv.id),
        procurar(),
        listarPosicoesContagem(leitor, inv.id),
        dadosFolhaContagem(leitor, inv.id),
        lerPosicaoContagem(leitor, inv.id, qr.token),
      ]);
      dados.forEach(verificarCegueira);
      expect(dados[5]).toBe(e.a.id);
      await prisma.codigoBarras.create({
        data: {
          empresaId: c.empresaId,
          itemId: e.item.id,
          codigo: "COLISAO",
          tipo: "OUTRO",
        },
      });
      await prisma.item.create({
        data: {
          empresaId: c.empresaId,
          nome: "Apareceria primeiro",
          codigoInterno: "COLISAO",
        },
      });
      const leitura = await buscarItensContagem(
        leitor,
        inv.id,
        "COLISAO",
        true,
      );
      verificarCegueira(leitura);
      expect(leitura.map((i) => i.id)).toEqual([e.item.id]);
      function procurar() {
        return buscarItensContagem(leitor, inv.id, e.item.codigoInterno, true);
      }
      expect(
        await registrarContagem(leitor, inv.id, linha.id, {
          rodada: 1,
          quantidade: "9",
        }),
      ).toBe("Contagem registrada.");
      expect(
        (await carregarContagem(leitor, inv.id)).linhas[0].quantidadeMinha,
      ).toBe("9");
      expect(
        (await carregarContagem(c, inv.id)).linhas[0].quantidadeMinha,
      ).toBeNull();
      await e.lancar({
        tipo: "ENTRADA",
        quantidade: "3",
        posicaoDestinoId: e.a.id,
      });
      await registrarContagem(leitor, inv.id, linha.id, {
        rodada: 1,
        quantidade: "8",
      });
      const registro = await prisma.inventarioContagem.findFirstOrThrow({
        where: { linhaId: linha.id },
      });
      expect(registro.saldoSistema.toFixed()).toBe("13");
      await encerrarRodada(c, inv.id, 1);
      const rodada2 = await carregarContagem(leitor, inv.id);
      verificarCegueira(rodada2);
      expect(rodada2.inventario.rodadaAtual).toBe(2);
      expect(rodada2.linhas[0].quantidadeMinha).toBeNull();
      const folha2 = await dadosFolhaContagem(leitor, inv.id);
      verificarCegueira(folha2);
      expect(folha2.linhas).toHaveLength(1);
      expect(folha2.linhas[0]).not.toHaveProperty("quantidade");
      await expect(
        registrarContagem(leitor, inv.id, linha.id, {
          rodada: 1,
          quantidade: "8",
        }),
      ).rejects.toMatchObject({ status: 409 });
      await registrarContagem(leitor, inv.id, linha.id, {
        rodada: 2,
        quantidade: "9",
      });
      expect((await dadosFolhaContagem(leitor, inv.id)).linhas).toHaveLength(0);
    } finally {
      await limpar(c);
    }
  }, 30000);

  it("inclui item encontrado uma vez, reutiliza a linha e rejeita outra unidade", async () => {
    const e = await prepararInventario();
    const { c, inv, item, b } = e;
    try {
      const leitor = { ...c, papel: "ESTOQUISTA" as const };
      const dados = {
        rodada: 1,
        itemId: item.id,
        posicaoId: b.id,
        quantidade: "2",
      };
      expect(await registrarItemEncontrado(leitor, inv.id, dados)).toBe(
        "Contagem registrada.",
      );
      expect(
        await registrarItemEncontrado(leitor, inv.id, {
          ...dados,
          quantidade: "3",
        }),
      ).toBe("Contagem registrada.");
      const linhas = (await carregarContagem(leitor, inv.id)).linhas;
      verificarCegueira(linhas);
      expect(linhas).toHaveLength(2);
      expect(linhas.find((l) => l.posicaoId === b.id)).toMatchObject({
        origem: "ENCONTRADA",
        quantidadeMinha: "3",
      });
      expect(await e.saldos()).toHaveLength(1);
      const outra = await criarContextoUnidade(c);
      await expect(
        registrarItemEncontrado(outra, inv.id, dados),
      ).rejects.toMatchObject({ status: 404 });
    } finally {
      await limpar(c);
    }
  }, 30000);
});
