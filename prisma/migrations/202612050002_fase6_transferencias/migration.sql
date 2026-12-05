-- CreateEnum
CREATE TYPE "StatusTransferencia" AS ENUM ('EM_TRANSITO', 'RECEBIDA', 'COM_DIVERGENCIA', 'CANCELADA');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "proxTransferencia" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Movimentacao" ADD COLUMN     "transferenciaId" TEXT;

-- CreateTable
CREATE TABLE "Transferencia" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "unidadeOrigemId" TEXT NOT NULL,
    "unidadeDestinoId" TEXT NOT NULL,
    "status" "StatusTransferencia" NOT NULL DEFAULT 'EM_TRANSITO',
    "observacao" TEXT,
    "referencia" TEXT,
    "criadoPorId" TEXT NOT NULL,
    "enviadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recebidoPorId" TEXT,
    "recebidoEm" TIMESTAMP(3),
    "canceladoPorId" TEXT,
    "canceladoEm" TIMESTAMP(3),
    "justificativaCancelamento" TEXT,
    "chaveIdempotencia" TEXT NOT NULL,

    CONSTRAINT "Transferencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransferenciaItem" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "transferenciaId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "quantidadeEnviada" DECIMAL(14,3) NOT NULL,
    "posicaoOrigemId" TEXT,
    "posicaoDestinoId" TEXT,
    "quantidadeRecebida" DECIMAL(14,3),
    "quantidadePerdida" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "quantidadeDevolvida" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "justificativaDivergencia" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TransferenciaItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Transferencia_empresaId_unidadeOrigemId_status_idx" ON "Transferencia"("empresaId", "unidadeOrigemId", "status");

-- CreateIndex
CREATE INDEX "Transferencia_empresaId_unidadeDestinoId_status_idx" ON "Transferencia"("empresaId", "unidadeDestinoId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Transferencia_empresaId_codigo_key" ON "Transferencia"("empresaId", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Transferencia_empresaId_chaveIdempotencia_key" ON "Transferencia"("empresaId", "chaveIdempotencia");

-- CreateIndex
CREATE INDEX "TransferenciaItem_transferenciaId_idx" ON "TransferenciaItem"("transferenciaId");

-- CreateIndex
CREATE INDEX "TransferenciaItem_empresaId_itemId_idx" ON "TransferenciaItem"("empresaId", "itemId");

-- CreateIndex
CREATE UNIQUE INDEX "TransferenciaItem_transferenciaId_itemId_posicaoOrigemId_key" ON "TransferenciaItem"("transferenciaId", "itemId", "posicaoOrigemId");

-- CreateIndex
CREATE INDEX "Movimentacao_transferenciaId_idx" ON "Movimentacao"("transferenciaId");

-- AddForeignKey
ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_transferenciaId_fkey" FOREIGN KEY ("transferenciaId") REFERENCES "Transferencia"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transferencia" ADD CONSTRAINT "Transferencia_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transferencia" ADD CONSTRAINT "Transferencia_unidadeOrigemId_fkey" FOREIGN KEY ("unidadeOrigemId") REFERENCES "Unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transferencia" ADD CONSTRAINT "Transferencia_unidadeDestinoId_fkey" FOREIGN KEY ("unidadeDestinoId") REFERENCES "Unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transferencia" ADD CONSTRAINT "Transferencia_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transferencia" ADD CONSTRAINT "Transferencia_recebidoPorId_fkey" FOREIGN KEY ("recebidoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transferencia" ADD CONSTRAINT "Transferencia_canceladoPorId_fkey" FOREIGN KEY ("canceladoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransferenciaItem" ADD CONSTRAINT "TransferenciaItem_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransferenciaItem" ADD CONSTRAINT "TransferenciaItem_transferenciaId_fkey" FOREIGN KEY ("transferenciaId") REFERENCES "Transferencia"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransferenciaItem" ADD CONSTRAINT "TransferenciaItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransferenciaItem" ADD CONSTRAINT "TransferenciaItem_posicaoOrigemId_fkey" FOREIGN KEY ("posicaoOrigemId") REFERENCES "Posicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransferenciaItem" ADD CONSTRAINT "TransferenciaItem_posicaoDestinoId_fkey" FOREIGN KEY ("posicaoDestinoId") REFERENCES "Posicao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


CREATE UNIQUE INDEX "TransferenciaItem_sem_posicao_key"
ON "TransferenciaItem" ("transferenciaId", "itemId") WHERE "posicaoOrigemId" IS NULL;

ALTER TABLE "TransferenciaItem" ADD CONSTRAINT "TransferenciaItem_quantidades_check" CHECK (
  "quantidadeEnviada" > 0 AND ("quantidadeRecebida" IS NULL OR "quantidadeRecebida" >= 0)
  AND "quantidadePerdida" >= 0 AND "quantidadeDevolvida" >= 0
  AND COALESCE("quantidadeRecebida", 0) + "quantidadePerdida" + "quantidadeDevolvida" <= "quantidadeEnviada"
);

ALTER TABLE "Transferencia"
  ADD CONSTRAINT "Transferencia_unidades_distintas" CHECK ("unidadeOrigemId" <> "unidadeDestinoId"),
  ADD CONSTRAINT "Transferencia_datas_status" CHECK (
    ("status" <> 'CANCELADA' OR "canceladoEm" IS NOT NULL)
    AND ("status" NOT IN ('RECEBIDA', 'COM_DIVERGENCIA') OR "recebidoEm" IS NOT NULL)
  );

ALTER TABLE "Movimentacao" ADD CONSTRAINT "Movimentacao_transferencia_com_documento"
CHECK ("tipo" NOT IN ('SAIDA_TRANSFERENCIA', 'ENTRADA_TRANSFERENCIA') OR "transferenciaId" IS NOT NULL);
