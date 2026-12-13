"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {  } from "@/lib/erros";
import { mensagemErroNaBorda } from "@/server/erros-borda";
import {
  idInventarioSchema,
  validarInventario,
} from "@/lib/validacao/inventario";
import { programacaoSchema } from "@/lib/validacao/programacao";
import { exigirPapel } from "@/server/permissoes";
import { contextoLocalizacao } from "@/server/tela-localizacao";
import {
  alterarSituacaoProgramacao,
  atualizarProgramacao,
  criarProgramacao,
} from "@/server/services/programacoes";
import { executarAgora } from "@/server/services/programacoes-execucao";
import type { ContextoUnidade, Resultado } from "@/types";

async function executar<T>(
  operacao: (c: ContextoUnidade) => Promise<T>,
): Promise<Resultado<T>> {
  try {
    const c = await contextoLocalizacao();
    exigirPapel(c);
    const data = await operacao(c);
    revalidatePath("/programacoes", "layout");
    revalidatePath("/dashboard");
    revalidatePath("/inventarios", "layout");
    return { ok: true, data };
  } catch (e) {
    return { ok: false, erro: await mensagemErroNaBorda(e) };
  }
}

export async function salvarProgramacao(id: string | null, entrada: unknown) {
  return executar(async (c) => {
    const d = validarInventario(programacaoSchema, entrada);
    const p =
      id === null
        ? await criarProgramacao(c, d)
        : await atualizarProgramacao(
            c,
            validarInventario(idInventarioSchema, id),
            d,
          );
    return p.id;
  });
}

const operacoes = z.enum(["pausar", "ativar", "deletar", "executar"]);

export async function gerenciarProgramacao(id: unknown, entrada: unknown) {
  return executar(async (c) => {
    const acao = validarInventario(operacoes, entrada);
    const codigo = validarInventario(idInventarioSchema, id);
    if (acao === "executar") {
      const resultado = await executarAgora(c, codigo);
      return (
        resultado && {
          status: resultado.status,
          mensagem: resultado.mensagem,
          inventarioId: resultado.inventarioId,
        }
      );
    }
    await alterarSituacaoProgramacao(c, codigo, acao);
    return null;
  });
}
