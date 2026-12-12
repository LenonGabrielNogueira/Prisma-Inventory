import { cookies } from "next/headers";
import type { Contexto } from "@/types";
import { listarUnidadesPermitidas, exigirAcessoUnidade } from "@/server/seguranca/acesso-unidade";
export const COOKIE_UNIDADE = "inventario-unidade";
export async function getUnidadeAtual(c: Contexto) {
  const jar = await cookies();
  const valor = jar.get(COOKIE_UNIDADE)?.value;
  const unidades = await listarUnidadesPermitidas(c);
  if (valor && unidades.some((u) => u.id === valor))
    return exigirAcessoUnidade(c, valor);
  if (valor) {
    // Server Components só têm cookies de leitura; Server Actions permitem apagar.
    try {
      jar.delete(COOKIE_UNIDADE);
    } catch {
      // O valor continua ignorado e será substituído quando a pessoa selecionar uma unidade.
    }
  }
  const primeira = unidades[0];
  if (!primeira) return null;
  return exigirAcessoUnidade(c, primeira.id);
}
