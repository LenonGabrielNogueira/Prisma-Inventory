-- CreateEnum
CREATE TYPE "TipoProgramacao" AS ENUM ('PROGRAMADO', 'ROTATIVO');

-- CreateEnum
CREATE TYPE "Recorrencia" AS ENUM ('UNICA', 'SEMANAL', 'QUINZENAL', 'MENSAL');

-- CreateEnum
CREATE TYPE "StatusExecucao" AS ENUM ('CRIADO', 'PULADO', 'FALHOU');

-- AlterTable
ALTER TABLE "Inventario" ADD COLUMN     "automatico" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "programacaoId" TEXT;

-- AlterTable
ALTER TABLE "InventarioLinha" ADD COLUMN     "confirmadaEm" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Programacao" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "unidadeId" TEXT NOT NULL,
    "tipo" "TipoProgramacao" NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "escopo" "EscopoInventario" NOT NULL,
    "categoriaId" TEXT,
    "secaoId" TEXT,
    "usarAltoValor" BOOLEAN NOT NULL DEFAULT false,
    "recorrencia" "Recorrencia" NOT NULL,
    "inicioEm" TIMESTAMP(3),
    "proximaExecucao" TIMESTAMP(3),
    "ultimaExecucaoEm" TIMESTAMP(3),
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criadoPorId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,
    "deletadoEm" TIMESTAMP(3),

    CONSTRAINT "Programacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramacaoItem" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "programacaoId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgramacaoItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramacaoExecucao" (
    "manual" BOOLEAN NOT NULL DEFAULT false,
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "programacaoId" TEXT NOT NULL,
    "previstaPara" TIMESTAMP(3) NOT NULL,
    "executadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "StatusExecucao" NOT NULL,
    "inventarioId" TEXT,
    "mensagem" TEXT,

    CONSTRAINT "ProgramacaoExecucao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Programacao_empresaId_unidadeId_ativa_proximaExecucao_idx" ON "Programacao"("empresaId", "unidadeId", "ativa", "proximaExecucao");

-- CreateIndex
CREATE INDEX "Programacao_ativa_proximaExecucao_idx" ON "Programacao"("ativa", "proximaExecucao");

-- CreateIndex
CREATE UNIQUE INDEX "ProgramacaoItem_programacaoId_itemId_key" ON "ProgramacaoItem"("programacaoId", "itemId");

-- CreateIndex
CREATE INDEX "ProgramacaoExecucao_programacaoId_executadaEm_idx" ON "ProgramacaoExecucao"("programacaoId", "executadaEm");

-- CreateIndex
CREATE UNIQUE INDEX "ProgramacaoExecucao_programacaoId_previstaPara_key" ON "ProgramacaoExecucao"("programacaoId", "previstaPara");

-- CreateIndex
CREATE INDEX "Inventario_programacaoId_idx" ON "Inventario"("programacaoId");

-- CreateIndex
CREATE INDEX "InventarioLinha_empresaId_itemId_status_confirmadaEm_idx" ON "InventarioLinha"("empresaId", "itemId", "status", "confirmadaEm");

-- AddForeignKey
ALTER TABLE "Inventario" ADD CONSTRAINT "Inventario_programacaoId_fkey" FOREIGN KEY ("programacaoId") REFERENCES "Programacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Programacao" ADD CONSTRAINT "Programacao_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Programacao" ADD CONSTRAINT "Programacao_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "Unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Programacao" ADD CONSTRAINT "Programacao_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Programacao" ADD CONSTRAINT "Programacao_secaoId_fkey" FOREIGN KEY ("secaoId") REFERENCES "Secao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Programacao" ADD CONSTRAINT "Programacao_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramacaoItem" ADD CONSTRAINT "ProgramacaoItem_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramacaoItem" ADD CONSTRAINT "ProgramacaoItem_programacaoId_fkey" FOREIGN KEY ("programacaoId") REFERENCES "Programacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramacaoItem" ADD CONSTRAINT "ProgramacaoItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramacaoExecucao" ADD CONSTRAINT "ProgramacaoExecucao_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramacaoExecucao" ADD CONSTRAINT "ProgramacaoExecucao_programacaoId_fkey" FOREIGN KEY ("programacaoId") REFERENCES "Programacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramacaoExecucao" ADD CONSTRAINT "ProgramacaoExecucao_inventarioId_fkey" FOREIGN KEY ("inventarioId") REFERENCES "Inventario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Inventario" DROP CONSTRAINT "Inventario_escopo_check";
ALTER TABLE "Inventario" ADD CONSTRAINT "Inventario_escopo_check" CHECK (
  ("escopo" = 'CATEGORIA' AND "categoriaId" IS NOT NULL AND "secaoId" IS NULL) OR
  ("escopo" = 'SECAO' AND "secaoId" IS NOT NULL AND "categoriaId" IS NULL) OR
  ("escopo" IN ('GERAL', 'ITENS') AND "categoriaId" IS NULL AND "secaoId" IS NULL)
);
ALTER TABLE "Programacao"
  ADD CONSTRAINT "Programacao_escopo_check" CHECK (
    ("escopo" = 'CATEGORIA' AND "categoriaId" IS NOT NULL AND "secaoId" IS NULL) OR
    ("escopo" = 'SECAO' AND "secaoId" IS NOT NULL AND "categoriaId" IS NULL) OR
    ("escopo" IN ('GERAL', 'ITENS') AND "categoriaId" IS NULL AND "secaoId" IS NULL)
  ),
  ADD CONSTRAINT "Programacao_tipo_check" CHECK (
    ("tipo" = 'ROTATIVO' AND "escopo" = 'ITENS' AND "recorrencia" <> 'UNICA') OR
    ("tipo" = 'PROGRAMADO' AND "escopo" <> 'ITENS')
  ),
  ADD CONSTRAINT "Programacao_ativa_check" CHECK (NOT "ativa" OR "proximaExecucao" IS NOT NULL),
  ADD CONSTRAINT "Programacao_alto_valor_check" CHECK (NOT "usarAltoValor" OR "tipo" = 'ROTATIVO');

UPDATE "InventarioLinha" SET "confirmadaEm" = "atualizadoEm" WHERE "status" = 'CONFIRMADA';
