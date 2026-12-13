DO $$ BEGIN
  CREATE EXTENSION IF NOT EXISTS unaccent;
EXCEPTION WHEN insufficient_privilege OR undefined_file THEN
  RAISE NOTICE 'unaccent indisponível; busca segue sem remoção de acentos';
END $$;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'unaccent') THEN
    EXECUTE $fn$CREATE OR REPLACE FUNCTION public.immutable_unaccent(text)
      RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
      AS 'SELECT public.unaccent(''public.unaccent'', $1)'$fn$;
    EXECUTE 'CREATE INDEX IF NOT EXISTS "Item_nome_unaccent_idx" ON "Item" USING gin (public.immutable_unaccent(lower("nome")) gin_trgm_ops)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS "Secao_nome_unaccent_idx" ON "Secao" USING gin (public.immutable_unaccent(lower("nome")) gin_trgm_ops)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS "Modulo_nome_unaccent_idx" ON "Modulo" USING gin (public.immutable_unaccent(lower("nome")) gin_trgm_ops)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS "Prateleira_nome_unaccent_idx" ON "Prateleira" USING gin (public.immutable_unaccent(lower("nome")) gin_trgm_ops)';
  END IF;
END $$;
