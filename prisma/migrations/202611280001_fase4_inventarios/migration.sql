-- CreateEnum
CREATE TYPE "EscopoInventario" AS ENUM ('GERAL', 'CATEGORIA', 'SECAO');

-- CreateEnum
CREATE TYPE "StatusInventario" AS ENUM ('EM_CONTAGEM', 'EM_REVISAO', 'CONCLUIDO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "StatusLinhaInventario" AS ENUM ('PENDENTE', 'CONTADA', 'CONFIRMADA', 'DISPENSADA');

-- CreateEnum
CREATE TYPE "AjusteLinha" AS ENUM ('NAO_AVALIADO', 'SEM_DIVERGENCIA', 'APLICADO', 'IGNORADO');

-- CreateEnum
CREATE TYPE "OrigemLinha" AS ENUM ('ESPERADA', 'ENCONTRADA');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "proxInventario" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Movimentacao" ADD COLUMN     "inventarioId" TEXT;

-- CreateTable
CREATE TABLE "Inventario" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "unidadeId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT,
    "escopo" "EscopoInventario" NOT NULL,
    "categoriaId" TEXT,
    "secaoId" TEXT,
    "status" "StatusInventario" NOT NULL DEFAULT 'EM_CONTAGEM',
    "rodadaAtual" INTEGER NOT NULL DEFAULT 1,
    "observacao" TEXT,
    "criadoPorId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "encerradoContagemEm" TIMESTAMP(3),
    "concluidoEm" TIMESTAMP(3),
    "concluidoPorId" TEXT,
    "canceladoEm" TIMESTAMP(3),
    "canceladoPorId" TEXT,
    "justificativaCancelamento" TEXT,

    CONSTRAINT "Inventario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventarioLinha" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "inventarioId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "posicaoId" TEXT,
    "origem" "OrigemLinha" NOT NULL DEFAULT 'ESPERADA',
    "status" "StatusLinhaInventario" NOT NULL DEFAULT 'PENDENTE',
    "quantidadeConfirmada" DECIMAL(14,3),
    "saldoReferencia" DECIMAL(14,3),
    "divergencia" DECIMAL(14,3),
    "ajusteStatus" "AjusteLinha" NOT NULL DEFAULT 'NAO_AVALIADO',
    "justificativa" TEXT,
    "movimentacaoId" TEXT,
    "erroAjuste" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventarioLinha_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventarioContagem" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "linhaId" TEXT NOT NULL,
    "rodada" INTEGER NOT NULL,
    "quantidade" DECIMAL(14,3) NOT NULL,
    "saldoSistema" DECIMAL(14,3) NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventarioContagem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Inventario_empresaId_unidadeId_status_idx" ON "Inventario"("empresaId", "unidadeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Inventario_empresaId_codigo_key" ON "Inventario"("empresaId", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "InventarioLinha_movimentacaoId_key" ON "InventarioLinha"("movimentacaoId");

-- CreateIndex
CREATE INDEX "InventarioLinha_inventarioId_status_idx" ON "InventarioLinha"("inventarioId", "status");

-- CreateIndex
CREATE INDEX "InventarioLinha_empresaId_itemId_idx" ON "InventarioLinha"("empresaId", "itemId");

-- CreateIndex
CREATE UNIQUE INDEX "InventarioLinha_inventarioId_itemId_posicaoId_key" ON "InventarioLinha"("inventarioId", "itemId", "posicaoId");

-- CreateIndex
CREATE UNIQUE INDEX "InventarioContagem_linhaId_rodada_key" ON "InventarioContagem"("linhaId", "rodada");

-- CreateIndex
CREATE INDEX "Movimentacao_inventarioId_idx" ON "Movimentacao"("inventarioId");

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_inventarioId_fkey" FOREIGN KEY ("inventarioId") REFERENCES "Inventario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inventario" ADD CONSTRAINT "Inventario_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inventario" ADD CONSTRAINT "Inventario_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "Unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inventario" ADD CONSTRAINT "Inventario_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inventario" ADD CONSTRAINT "Inventario_secaoId_fkey" FOREIGN KEY ("secaoId") REFERENCES "Secao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inventario" ADD CONSTRAINT "Inventario_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inventario" ADD CONSTRAINT "Inventario_concluidoPorId_fkey" FOREIGN KEY ("concluidoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inventario" ADD CONSTRAINT "Inventario_canceladoPorId_fkey" FOREIGN KEY ("canceladoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventarioLinha" ADD CONSTRAINT "InventarioLinha_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventarioLinha" ADD CONSTRAINT "InventarioLinha_inventarioId_fkey" FOREIGN KEY ("inventarioId") REFERENCES "Inventario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventarioLinha" ADD CONSTRAINT "InventarioLinha_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventarioLinha" ADD CONSTRAINT "InventarioLinha_posicaoId_fkey" FOREIGN KEY ("posicaoId") REFERENCES "Posicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventarioLinha" ADD CONSTRAINT "InventarioLinha_movimentacaoId_fkey" FOREIGN KEY ("movimentacaoId") REFERENCES "Movimentacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventarioContagem" ADD CONSTRAINT "InventarioContagem_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventarioContagem" ADD CONSTRAINT "InventarioContagem_linhaId_fkey" FOREIGN KEY ("linhaId") REFERENCES "InventarioLinha"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventarioContagem" ADD CONSTRAINT "InventarioContagem_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Restrições que o Prisma Schema não representa.
CREATE UNIQUE INDEX "InventarioLinha_par_sem_posicao_key"
ON "InventarioLinha" ("inventarioId", "itemId") WHERE "posicaoId" IS NULL;
ALTER TABLE "Inventario" ADD CONSTRAINT "Inventario_escopo_check" CHECK (
  ("escopo" = 'GERAL' AND "categoriaId" IS NULL AND "secaoId" IS NULL) OR
  ("escopo" = 'CATEGORIA' AND "categoriaId" IS NOT NULL AND "secaoId" IS NULL) OR
  ("escopo" = 'SECAO' AND "secaoId" IS NOT NULL AND "categoriaId" IS NULL)
);
ALTER TABLE "InventarioContagem" ADD CONSTRAINT "InventarioContagem_quantidades_check"
CHECK ("quantidade" >= 0 AND "saldoSistema" >= 0);
ALTER TABLE "InventarioLinha" ADD CONSTRAINT "InventarioLinha_ajuste_aplicado_check"
CHECK ("ajusteStatus" <> 'APLICADO' OR "movimentacaoId" IS NOT NULL);
