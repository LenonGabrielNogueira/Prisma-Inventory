import { prisma } from "@/server/db";
import type { ContextoUnidade } from "@/types";
import { filtroUnidade } from "./localizacoes";
import { validarUnidade } from "./unidades";

export type AvisoInventario = {
  id: string;
  tipo:
    | "EXECUCAO"
    | "INVENTARIO_ABERTO"
    | "PROXIMA_EXECUCAO"
    | "TRANSFERENCIA_ATRASADA"
    | "TRANSFERENCIA_DIVERGENTE";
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
  const [execucoes, inventarios, proximas, transferencias] = await Promise.all([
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
    prisma.transferencia.findMany({
      where: {
        empresaId: c.empresaId,
        OR: [
          {
            status: "EM_TRANSITO",
            unidadeDestinoId: c.unidadeId,
            enviadoEm: { lt: new Date(+agora - 3 * 86400000) },
          },
          ...(c.papel === "ESTOQUISTA"
            ? []
            : [
                {
                  status: "COM_DIVERGENCIA" as const,
                  OR: [
                    { unidadeOrigemId: c.unidadeId },
                    { unidadeDestinoId: c.unidadeId },
                  ],
                },
              ]),
        ],
      },
      select: {
        id: true,
        codigo: true,
        status: true,
        enviadoEm: true,
        recebidoEm: true,
      },
      orderBy: [{ enviadoEm: "asc" }, { id: "asc" }],
    }),
  ]);
  return [
    ...transferencias.map((t): AvisoInventario => ({
      id: t.id,
      tipo:
        t.status === "EM_TRANSITO"
          ? "TRANSFERENCIA_ATRASADA"
          : "TRANSFERENCIA_DIVERGENTE",
      data: t.recebidoEm ?? t.enviadoEm,
      titulo:
        t.codigo +
        (t.status === "EM_TRANSITO"
          ? " · Em trânsito há mais de 3 dias"
          : " · Divergência pendente"),
      motivo: null,
      href: "/transferencias/" + t.id,
    })),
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
