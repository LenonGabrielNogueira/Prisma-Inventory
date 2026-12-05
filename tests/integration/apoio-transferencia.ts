import { randomUUID } from "node:crypto";
import { criarContextoUnidade } from "./apoio";
import { prepararEstoque } from "./apoio-estoque";
import { salvarLocalizacao } from "@/server/services/localizacoes";
import {
  enviarTransferencia,
  obterTransferencia,
} from "@/server/services/transferencias";
import type { z } from "zod";
import type { enviarTransferenciaSchema } from "@/lib/validacao/transferencia";

type Envio = z.input<typeof enviarTransferenciaSchema>;

export async function prepararTransferencia() {
  const base = await prepararEstoque();
  const destino = await criarContextoUnidade(base.c);
  const secao = await salvarLocalizacao(destino, {
    tipo: "SECAO",
    codigo: "D",
    nome: "Destino",
  });
  const modulo = await salvarLocalizacao(destino, {
    tipo: "MODULO",
    paiId: secao.id,
  });
  const prateleira = await salvarLocalizacao(destino, {
    tipo: "PRATELEIRA",
    paiId: modulo.id,
  });
  const posicaoDestino = await salvarLocalizacao(destino, {
    tipo: "POSICAO",
    paiId: prateleira.id,
  });
  const dadosEnvio = (dados: Partial<Envio> = {}): Envio => ({
    unidadeOrigemId: base.c.unidadeId,
    unidadeDestinoId: destino.unidadeId,
    chaveIdempotencia: randomUUID(),
    itens: [{ itemId: base.item.id, quantidade: "1" }],
    ...dados,
  });
  const enviar = async (dados: Partial<Envio> = {}) =>
    obterTransferencia(
      base.c,
      (await enviarTransferencia(base.c, dadosEnvio(dados))).id,
    );
  return { ...base, destino, posicaoDestino, dadosEnvio, enviar };
}
