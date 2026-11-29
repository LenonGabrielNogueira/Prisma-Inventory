import { prisma } from "@/server/db";
import type { ContextoUnidade } from "@/types";
import { filtroUnidade } from "./localizacoes";
import { validarUnidade } from "./unidades";

export type AvisoInventario = {
  id: string;
  tipo: "EXECUCAO" | "INVENTARIO_ABERTO" | "PROXIMA_EXECUCAO";
  data: Date;
  titulo: string;
  motivo: string | null;
  href: string;
};

const SETE_DIAS = 7 * 86400000;

export async function listarAvisos(
  c: ContextoUnidade,
  agora = new Date(),
): Promise<AvisoInventario[]> {
  await validarUnidade(c, c.unidadeId);
  const unidade = filtroUnidade(c);
  const limite = new Date(+agora - SETE_DIAS);
  const [execucoes, inventarios, proximas] = await Promise.all([
    prisma.programacaoExecucao.findMany({
      where: {
        empresaId: c.empresaId,
        programacao: { ...unidade, deletadoEm: null },
        status: { in: ["PULADO", "FALHOU"] },
        executadaEm: { gte: limite, lte: agora },
      },
      include: { programacao: { select: { nome: true } } },
      orderBy: { executadaEm: "desc" },
    }),
    prisma.inventario.findMany({
      where: {
        ...unidade,
        status: { in: ["EM_CONTAGEM", "EM_REVISAO"] },
        criadoEm: { lt: limite },
      },
      select: { id: true, codigo: true, criadoEm: true },
      orderBy: { criadoEm: "asc" },
    }),
    prisma.programacao.findMany({
      where: {
        ...unidade,
        deletadoEm: null,
        ativa: true,
        proximaExecucao: { gte: agora, lte: new Date(+agora + SETE_DIAS) },
      },
      select: { id: true, nome: true, proximaExecucao: true },
      orderBy: { proximaExecucao: "asc" },
    }),
  ]);
  return [
    ...execucoes.map((e): AvisoInventario => ({
      id: e.id,
      tipo: "EXECUCAO",
      data: e.executadaEm,
      motivo: e.mensagem,
      titulo:
        e.programacao.nome +
        (e.status === "PULADO" ? " · Execução pulada" : " · Falha na execução"),
      href: "/programacoes/" + e.programacaoId,
    })),
    ...inventarios.map((i): AvisoInventario => ({
      id: i.id,
      tipo: "INVENTARIO_ABERTO",
      data: i.criadoEm,
      motivo: null,
      titulo: i.codigo + " · Em aberto há mais de 7 dias",
      href: "/inventarios/" + i.id,
    })),
    ...proximas.map((p): AvisoInventario => ({
      id: p.id,
      tipo: "PROXIMA_EXECUCAO",
      data: p.proximaExecucao!,
      motivo: null,
      titulo: p.nome + " · Próxima execução",
      href: "/programacoes/" + p.id,
    })),
  ];
}
