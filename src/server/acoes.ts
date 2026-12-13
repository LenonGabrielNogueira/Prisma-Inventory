import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import type { z } from "zod";
import type { Contexto, Resultado } from "@/types";
import { getContexto } from "@/server/contexto";
import { mensagemErroNaBorda } from "@/server/erros-borda";
import { mensagemValidacao } from "@/lib/i18n/mensagem-validacao";

export async function executarAcao<S extends z.ZodTypeAny>(
  schema: S,
  entrada: unknown,
  servico: (c: Contexto, dados: z.output<S>) => Promise<unknown>,
): Promise<Resultado<null>> {
  const validado = schema.safeParse(entrada);
  if (!validado.success) {
    const t = await getTranslations("erros");
    return { ok: false, erro: mensagemValidacao(validado.error.issues[0], t as never) };
  }
  try {
    await servico(await getContexto(), validado.data);
    revalidatePath("/", "layout");
    return { ok: true, data: null };
  } catch (e) {
    return { ok: false, erro: await mensagemErroNaBorda(e) };
  }
}