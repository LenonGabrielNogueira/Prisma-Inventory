ALTER TABLE "Empresa"
  ADD COLUMN "idiomaPadrao" TEXT NOT NULL DEFAULT 'pt-BR',
  ADD COLUMN "moeda" TEXT NOT NULL DEFAULT 'BRL',
  ADD COLUMN "configuracaoRegionalConfirmadaEm" TIMESTAMP(3);
ALTER TABLE "Empresa" ADD CONSTRAINT "Empresa_moeda_formato_check" CHECK ("moeda" ~ '^[A-Z]{3}$');
ALTER TABLE "Unidade" ADD COLUMN "fusoHorario" TEXT NOT NULL DEFAULT 'America/Sao_Paulo';
ALTER TABLE "Usuario" ADD COLUMN "anonimizadoEm" TIMESTAMP(3);
CREATE TABLE "PreferenciaUsuario" (
  "clerkId" TEXT NOT NULL,
  "idioma" TEXT,
  "formatoRegional" TEXT,
  "atualizadoEm" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PreferenciaUsuario_pkey" PRIMARY KEY ("clerkId")
);

-- Preserva o idioma e o formato que eram exibidos antes da Fase 9.
INSERT INTO "PreferenciaUsuario" ("clerkId", "idioma", "formatoRegional", "atualizadoEm")
SELECT DISTINCT "clerkId", 'pt-BR', 'pt-BR', CURRENT_TIMESTAMP
FROM "Usuario"
ON CONFLICT ("clerkId") DO NOTHING;
