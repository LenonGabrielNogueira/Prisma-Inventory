import { randomUUID } from "node:crypto";
import type { Prisma, Programacao, StatusExecucao } from "@prisma/client";
import { AppError, ConflitoDeDados } from "@/lib/erros";
import { formatarDataProgramacao, proximaOcorrencia } from "@/lib/recorrencia";
import type { EntradaInventario } from "@/lib/validacao/inventario";
import { prisma } from "@/server/db";
import { exigirPapel } from "@/server/permissoes";
import type { ContextoUnidade } from "@/types";
import { criarInventarioInterno, InventarioSemLinhas } from "./inventarios";
import { listarItensAltoValor, travarProgramacao } from "./programacoes";

const opcoes = { timeout: 30000, maxWait: 15000 };

async function resolverEscopo(
  tx: Prisma.TransactionClient,
  p: Programacao,
): Promise<EntradaInventario> {
  switch (p.escopo) {
    case "GERAL":
      return { escopo: p.escopo };
    case "CATEGORIA":
      return { escopo: p.escopo, categoriaId: p.categoriaId! };
    case "SECAO":
      return { escopo: p.escopo, secaoId: p.secaoId! };
    case "ITENS": {
      const itens = p.usarAltoValor
        ? await listarItensAltoValor(p, tx)
        : await tx.programacaoItem.findMany({
            where: { programacaoId: p.id, empresaId: p.empresaId },
            select: { itemId: true },
          });
      return {
        escopo: p.escopo,
        itemIds: itens.map((i) => ("id" in i ? i.id : i.itemId)),
      };
    }
  }
}

async function registrarOcorrencia(
  tx: Prisma.TransactionClient,
  p: Programacao,
  previstaPara: Date,
  agora: Date,
  manual: boolean,
) {
  const id = randomUUID();
  const unidade = await tx.unidade.findFirst({ where: { id: p.unidadeId, empresaId: p.empresaId }, select: { fusoHorario: true } });
  const fuso = unidade?.fusoHorario ?? "America/Sao_Paulo";
  const inseridas = await tx.$executeRaw`
    INSERT INTO "ProgramacaoExecucao" (id, "empresaId", "programacaoId", "previstaPara", "executadaEm", status, manual)
    VALUES (${id}, ${p.empresaId}, ${p.id}, ${previstaPara}::timestamptz AT TIME ZONE 'UTC',
      ${agora}::timestamptz AT TIME ZONE 'UTC', 'FALHOU', ${manual})
    ON CONFLICT ("programacaoId", "previstaPara") DO NOTHING
  `;
  const unica = p.recorrencia === "UNICA";
  const agenda = {
    ativa: unica ? false : p.ativa,
    proximaExecucao: unica
      ? null
      : manual
        ? p.proximaExecucao
        : proximaOcorrencia(
            previstaPara,
            p.recorrencia,
            agora,
            p.inicioEm ?? previstaPara,
            fuso,
          ),
  };
  if (!inseridas) {
    // Uma execução manual pode coincidir com o instante agendado.
    if (!manual)
      await tx.programacao.update({ where: { id: p.id }, data: agenda });
    return null;
  }

  let status: StatusExecucao = "CRIADO";
  let inventarioId: string | null = null;
  let mensagem: string | null = null;
  await tx.$executeRaw`SAVEPOINT gerar_inventario`;
  try {
    const escopo = await resolverEscopo(tx, p);
    const inventario = await criarInventarioInterno(
      tx,
      {
        empresaId: p.empresaId,
        unidadeId: p.unidadeId,
        usuarioId: p.criadoPorId,
      },
      {
        ...escopo,
            nome: p.nome + " - " + formatarDataProgramacao(previstaPara, true, fuso),
      },
      p.id,
    );
    inventarioId = inventario.id;
  } catch (erro) {
    // PostgreSQL exige voltar ao savepoint antes de continuar após um erro de SQL.
    await tx.$executeRaw`ROLLBACK TO SAVEPOINT gerar_inventario`;
    status =
      erro instanceof ConflitoDeDados || erro instanceof InventarioSemLinhas
        ? "PULADO"
        : "FALHOU";
    mensagem =
      erro instanceof AppError
        ? erro.message
        : "Não foi possível gerar o inventário.";
    if (!(erro instanceof AppError))
      console.error(
        "Falha ao gerar inventário da programação",
        p.id,
        erro instanceof Error ? erro.name : "Erro desconhecido",
      );
  }
  await tx.$executeRaw`RELEASE SAVEPOINT gerar_inventario`;

  await tx.programacao.update({
    where: { id: p.id },
    data: { ...agenda, ultimaExecucaoEm: agora },
  });
  return tx.programacaoExecucao.update({
    where: { id },
    data: { status, inventarioId, mensagem },
  });
}

export async function executarProgramacao(
  id: string,
  previstaPara: Date,
  agora = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const p = await travarProgramacao(tx, id);
    if (
      !p?.ativa ||
      +p.proximaExecucao! !== +previstaPara ||
      previstaPara > agora
    )
      return null;
    return registrarOcorrencia(tx, p, previstaPara, agora, false);
  }, opcoes);
}

export async function executarAgora(
  c: ContextoUnidade,
  id: string,
  agora = new Date(),
) {
  exigirPapel(c);
  return prisma.$transaction(async (tx) => {
    const p = (await travarProgramacao(tx, id, c))!;
    // Reaproveita o resultado de solicitações simultâneas antes de verificar a pausa.
    const recentes = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "ProgramacaoExecucao"
      WHERE "programacaoId" = ${id} AND "empresaId" = ${c.empresaId}
        AND manual
        AND "executadaEm" BETWEEN (${new Date(+agora - 2000)}::timestamptz AT TIME ZONE 'UTC')
          AND (${new Date(+agora + 2000)}::timestamptz AT TIME ZONE 'UTC')
      ORDER BY "executadaEm" DESC LIMIT 1
    `;
    if (recentes[0])
      return tx.programacaoExecucao.findUniqueOrThrow({
        where: { id: recentes[0].id },
      });
    if (!p.ativa) throw new AppError("Ative a programação antes de executar.");
    return registrarOcorrencia(tx, p, agora, agora, true);
  }, opcoes);
}

export async function executarVencidas(agora = new Date()) {
  const vencidas = await prisma.programacao.findMany({
    where: { ativa: true, deletadoEm: null, proximaExecucao: { lte: agora } },
    select: { id: true, proximaExecucao: true },
    orderBy: [{ proximaExecucao: "asc" }, { id: "asc" }],
    take: 50,
  });
  let processadas = 0;
  let falhas = 0;
  for (const p of vencidas) {
    try {
      if (await executarProgramacao(p.id, p.proximaExecucao!, agora))
        processadas++;
    } catch (erro) {
      falhas++;
      console.error(
        "Falha ao processar ocorrência da programação",
        p.id,
        erro instanceof Error ? erro.name : "Erro desconhecido",
      );
    }
  }
  return { processadas, falhas };
}
