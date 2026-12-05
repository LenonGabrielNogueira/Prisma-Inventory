import { criarContextoUnidade, limpar, temBanco } from "./apoio";
import { expect, it } from "vitest";
import { prisma } from "@/server/db";
import { listarAvisos } from "@/server/services/avisos";
import { criarProgramacao } from "@/server/services/programacoes";
import { prepararTransferencia } from "./apoio-transferencia";
import { receberTransferencia } from "@/server/services/transferencias";

it.skipIf(!temBanco)(
  "avisa atrasos no destino e divergências apenas à gestão das unidades envolvidas",
  async () => {
    const f = await prepararTransferencia();
    const terceira = await criarContextoUnidade(f.c);
    try {
      await f.lancar({ tipo: "ENTRADA", quantidade: "3" });
      const [atrasada, divergente, recente] = [
        await f.enviar(),
        await f.enviar(),
        await f.enviar(),
      ];
      await receberTransferencia(f.destino, {
        id: divergente.id,
        itens: [{ id: divergente.itens[0].id, quantidadeRecebida: "0" }],
      });
      const agora = new Date("2030-01-10T12:00:00Z");
      await prisma.transferencia.update({
        where: { id: atrasada.id },
        data: { enviadoEm: new Date("2030-01-06T12:00:00Z") },
      });
      await prisma.transferencia.update({
        where: { id: divergente.id },
        data: { enviadoEm: new Date("2030-01-09T12:00:00Z") },
      });
      await prisma.transferencia.update({
        where: { id: recente.id },
        data: { enviadoEm: new Date("2030-01-07T12:00:00Z") },
      });
      expect(
        (await listarAvisos({ ...f.destino, papel: "ESTOQUISTA" }, agora)).map(
          (a) => a.id,
        ),
      ).toEqual([atrasada.id]);
      expect((await listarAvisos(f.destino, agora)).map((a) => a.id)).toEqual([
        atrasada.id,
        divergente.id,
      ]);
      expect((await listarAvisos(f.c, agora)).map((a) => a.id)).toEqual([
        divergente.id,
      ]);
      expect(await listarAvisos(terceira, agora)).toEqual([]);
    } finally {
      await limpar(f.c);
    }
  },
);

it.skipIf(!temBanco)(
  "deriva avisos com motivos e datas somente na unidade atual",
  async () => {
    const c = await criarContextoUnidade();
    const outra = await criarContextoUnidade(c);
    const agora = new Date("2030-01-10T12:00:00Z");
    const inicio = new Date("2030-01-01T12:00:00Z");
    const recente = new Date("2030-01-09T12:00:00Z");
    const futuro = new Date("2030-01-11T12:00:00Z");
    try {
      const entrada = {
        nome: "Programação",
        tipo: "PROGRAMADO",
        escopo: "GERAL",
        recorrencia: "SEMANAL",
        proximaExecucao: futuro,
      };
      const p = await criarProgramacao(c, entrada, agora);
      const q = await criarProgramacao(outra, entrada, agora);
      for (const [i, programacaoId, executadaEm, status] of [
        [1, p.id, recente, "PULADO"],
        [2, p.id, recente, "FALHOU"],
        [3, p.id, inicio, "FALHOU"],
        [4, q.id, recente, "PULADO"],
      ] as const)
        await prisma.programacaoExecucao.create({
          data: {
            empresaId: c.empresaId,
            programacaoId,
            executadaEm,
            previstaPara: new Date(+executadaEm + i),
            status,
            mensagem: String(i),
          },
        });
      for (const [codigo, unidadeId, criadoEm, status] of [
        ["INV-1", c.unidadeId, inicio, "EM_CONTAGEM"],
        ["INV-2", c.unidadeId, inicio, "EM_REVISAO"],
        ["INV-3", c.unidadeId, recente, "EM_CONTAGEM"],
        ["INV-4", outra.unidadeId, inicio, "EM_CONTAGEM"],
        ["INV-5", c.unidadeId, inicio, "CANCELADO"],
      ] as const)
        await prisma.inventario.create({
          data: {
            empresaId: c.empresaId,
            unidadeId,
            criadoPorId: c.usuarioId,
            codigo,
            escopo: "GERAL",
            criadoEm,
            status,
          },
        });
      await criarProgramacao(
        c,
        { ...entrada, proximaExecucao: new Date("2030-01-18T12:00:00Z") },
        agora,
      );
      const avisos = await listarAvisos({ ...c, papel: "ESTOQUISTA" }, agora);
      expect(
        avisos
          .filter((a) => a.tipo === "EXECUCAO")
          .map((a) => a.motivo)
          .sort(),
      ).toEqual(["1", "2"]);
      expect(
        avisos
          .filter((a) => a.tipo === "INVENTARIO_ABERTO")
          .map((a) => a.titulo.split(" ")[0])
          .sort(),
      ).toEqual(["INV-1", "INV-2"]);
      expect(
        avisos.filter((a) => a.tipo === "PROXIMA_EXECUCAO").map((a) => a.href),
      ).toEqual(["/programacoes/" + p.id]);
    } finally {
      await limpar(c);
    }
  },
);
