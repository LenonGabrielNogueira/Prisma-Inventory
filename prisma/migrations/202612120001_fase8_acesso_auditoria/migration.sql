CREATE TABLE "UsuarioUnidade" (
  "id" TEXT NOT NULL,
  "empresaId" TEXT NOT NULL,
  "usuarioId" TEXT NOT NULL,
  "unidadeId" TEXT NOT NULL,
  "criadoPorId" TEXT,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UsuarioUnidade_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "UsuarioUnidade_usuarioId_unidadeId_key" ON "UsuarioUnidade"("usuarioId", "unidadeId");
CREATE INDEX "UsuarioUnidade_empresaId_unidadeId_idx" ON "UsuarioUnidade"("empresaId", "unidadeId");
ALTER TABLE "UsuarioUnidade" ADD CONSTRAINT "UsuarioUnidade_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UsuarioUnidade" ADD CONSTRAINT "UsuarioUnidade_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UsuarioUnidade" ADD CONSTRAINT "UsuarioUnidade_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "Unidade"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "EventoAuditoria" (
  "id" TEXT NOT NULL,
  "empresaId" TEXT NOT NULL,
  "unidadeId" TEXT,
  "usuarioId" TEXT,
  "acao" TEXT NOT NULL,
  "entidade" TEXT NOT NULL,
  "entidadeId" TEXT,
  "resumo" TEXT NOT NULL,
  "detalhe" JSONB,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EventoAuditoria_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EventoAuditoria_empresaId_criadoEm_idx" ON "EventoAuditoria"("empresaId", "criadoEm");
CREATE INDEX "EventoAuditoria_empresaId_acao_criadoEm_idx" ON "EventoAuditoria"("empresaId", "acao", "criadoEm");
CREATE INDEX "EventoAuditoria_empresaId_usuarioId_criadoEm_idx" ON "EventoAuditoria"("empresaId", "usuarioId", "criadoEm");
ALTER TABLE "EventoAuditoria" ADD CONSTRAINT "EventoAuditoria_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventoAuditoria" ADD CONSTRAINT "EventoAuditoria_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "Unidade"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EventoAuditoria" ADD CONSTRAINT "EventoAuditoria_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "UsuarioUnidade" ("id", "empresaId", "usuarioId", "unidadeId")
SELECT 'uu_' || md5(u."id" || ':' || un."id"), u."empresaId", u."id", un."id"
FROM "Usuario" u JOIN "Unidade" un ON un."empresaId" = u."empresaId" AND un."ativa" = true
WHERE u."papel" <> 'ADMIN' AND u."removidoEm" IS NULL
ON CONFLICT ("usuarioId", "unidadeId") DO NOTHING;

CREATE FUNCTION bloquear_mutacao_evento_auditoria() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'EventoAuditoria é imutável' USING ERRCODE = '55000';
  END IF;
  IF current_setting('app.retencao_auditoria', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Exclusão de EventoAuditoria não autorizada' USING ERRCODE = '55000';
  END IF;
  RETURN OLD;
END;
$$;
CREATE TRIGGER "EventoAuditoria_imutavel" BEFORE UPDATE OR DELETE ON "EventoAuditoria"
FOR EACH ROW EXECUTE FUNCTION bloquear_mutacao_evento_auditoria();
