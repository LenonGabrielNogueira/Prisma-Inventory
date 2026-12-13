import { getTranslations } from "next-intl/server";
import { AppError, mensagemErro } from "@/lib/erros";

export async function mensagemErroNaBorda(e: unknown) {
  const t = await getTranslations("erros");
  if (e instanceof AppError && e.codigo) {
    try {
      const traduzir = t as unknown as (
        chave: string,
        parametros?: Record<string, string | number>,
      ) => string;
      return traduzir(e.codigo, e.parametros);
    } catch {
      // Mensagem de catálogo ausente: mantém a alternativa escrita no erro.
    }
  }
  return mensagemErro(e);
}
