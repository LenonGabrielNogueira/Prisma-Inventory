import type { Papel } from "@prisma/client";
export type Contexto = {
  empresaId: string;
  usuarioId: string;
  papel: Papel;
  unidadesPermitidas?: { id: string; nome: string }[];
  idioma?: string;
  formatoRegional?: string;
  moeda?: string;
  fusoHorario?: string;
};
export type ContextoUnidade = Contexto & { unidadeId: string };
export type Resultado<T> = { ok: true; data: T } | { ok: false; erro: string };
