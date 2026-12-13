"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppError } from "@/lib/erros";
import { mensagemErroNaBorda } from "@/server/erros-borda";
import { contextoLocalizacao } from "@/server/tela-localizacao";
import { tokenSchema } from "@/lib/validacao/qrcode";
import {
  criarInventarioSchema,
  contagemSchema,
  extraSchema,
  idInventarioSchema,
  justificativaInventarioSchema,
  justificativaObrigatoriaSchema,
  justificativaOpcionalSchema,
  rodadaSchema,
  validarInventario,
} from "@/lib/validacao/inventario";
import {
  cancelarInventario,
  criarInventario,
  preverInventario,
} from "@/server/services/inventarios";
import {
  buscarItensContagem,
  lerPosicaoContagem,
  registrarContagem,
  registrarItemEncontrado,
} from "@/server/services/inventario-contagem";
import {
  encerrarRodada,
  resolverLinhaContagem,
} from "@/server/services/inventario-rodadas";
import {
  aplicarAjuste,
  aplicarTodosAjustes,
  concluirInventario,
  ignorarAjuste,
} from "@/server/services/inventario-revisao";
import type { ContextoUnidade, Resultado } from "@/types";

async function executar<S extends z.ZodType, T>(
  schema: S,
  entrada: unknown,
  servico: (c: ContextoUnidade, dados: z.output<S>) => Promise<T>,
  mutacao = false,
): Promise<Resultado<T>> {
  try {
    const dados = validarInventario(schema, entrada);
    const data = await servico(await contextoLocalizacao(), dados);
    if (mutacao) {
      revalidatePath("/inventarios", "layout");
      revalidatePath("/movimentacoes");
    }
    return { ok: true, data };
  } catch (e) {
    return { ok: false, erro: await mensagemErroNaBorda(e) };
  }
}

export async function preverLinhas(entrada: unknown) {
  return executar(criarInventarioSchema, entrada, preverInventario);
}

export async function iniciarInventario(entrada: unknown) {
  return executar(criarInventarioSchema, entrada, criarInventario, true);
}

const id = idInventarioSchema;
const base = z.object({ id });
const linha = base.extend({ linhaId: id });

export async function salvarContagem(entrada: unknown) {
  return executar(
    linha.extend(contagemSchema.shape),
    entrada,
    (c, d) => registrarContagem(c, d.id, d.linhaId, d),
    true,
  );
}
export async function salvarItemExtra(entrada: unknown) {
  return executar(
    base.extend(extraSchema.shape),
    entrada,
    (c, d) => registrarItemEncontrado(c, d.id, d),
    true,
  );
}

export async function procurarItemCego(entrada: unknown) {
  return executar(
    base.extend({ termo: z.string().trim().max(100), exato: z.boolean() }),
    entrada,
    (c, d) => buscarItensContagem(c, d.id, d.termo, d.exato),
  );
}

export async function lerQrContagem(entrada: unknown) {
  return executar(base.extend({ token: tokenSchema }), entrada, (c, d) =>
    lerPosicaoContagem(c, d.id, d.token),
  );
}

const motivo = justificativaInventarioSchema;
const gestao = z.discriminatedUnion("acao", [
  base.extend({ acao: z.literal("encerrar"), rodada: rodadaSchema }),
  base.extend({
    acao: z.literal("cancelar"),
    justificativa: justificativaObrigatoriaSchema,
  }),
  base.extend({ acao: z.literal("concluir") }),
  linha.extend({
    acao: z.enum(["confirmar", "dispensar"]),
    rodada: rodadaSchema,
    justificativa: motivo,
  }),
  linha.extend({
    acao: z.literal("ignorar"),
    justificativa: justificativaObrigatoriaSchema,
  }),
  linha.extend({
    acao: z.literal("aplicar"),
    justificativa: justificativaOpcionalSchema,
  }),
]);

export async function gerenciarInventario(entrada: unknown) {
  return executar(
    gestao,
    entrada,
    async (c, d) => {
      switch (d.acao) {
        case "encerrar":
          await encerrarRodada(c, d.id, d.rodada);
          break;
        case "cancelar":
          await cancelarInventario(c, d.id, d.justificativa);
          break;
        case "concluir":
          await concluirInventario(c, d.id);
          break;
        case "confirmar":
        case "dispensar":
          await resolverLinhaContagem(
            c,
            d.id,
            d.linhaId,
            d.rodada,
            d.acao,
            d.justificativa,
          );
          break;
        case "ignorar":
          await ignorarAjuste(c, d.id, d.linhaId, d.justificativa);
          break;
        case "aplicar": {
          const r = await aplicarAjuste(c, d.id, d.linhaId, d.justificativa);
          if (!r.ok) {
            revalidatePath("/inventarios", "layout");
            throw new AppError(r.erro);
          }
        }
      }
      return null;
    },
    true,
  );
}

export async function aprovarEmLote(entrada: unknown) {
  return executar(base.extend({ apos: id.optional() }), entrada, (c, d) =>
    aplicarTodosAjustes(c, d.id, { apos: d.apos, limite: 20 }),
  );
}
