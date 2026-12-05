import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { limpar, temBanco } from "./apoio";
import { prepararTransferencia } from "./apoio-transferencia";
import { prisma } from "@/server/db";
import { saldoNaPosicao } from "@/server/services/saldos";
import {
  enviarTransferencia,
  receberTransferencia,
} from "@/server/services/transferencias";

describe.skipIf(!temBanco)("concorrência de transferências", () => {
  let f: Awaited<ReturnType<typeof prepararTransferencia>>;
  beforeEach(async () => {
    f = await prepararTransferencia();
  });
  afterEach(async () => {
    if (f) await limpar(f.c);
  });

  it("50 envios disputam saldo 30 e só 30 são lançados com códigos diferentes", async () => {
    await f.lancar({ tipo: "ENTRADA", quantidade: "30" });
    const r = await Promise.allSettled(
      Array.from({ length: 50 }, () =>
        enviarTransferencia(f.c, f.dadosEnvio()),
      ),
    );
    const sucessos = r.flatMap((x) =>
      x.status === "fulfilled" ? [x.value] : [],
    );
    expect(sucessos).toHaveLength(30);
    expect(new Set(sucessos.map((t) => t.codigo)).size).toBe(30);
    for (const x of r)
      if (x.status === "rejected")
        expect(x.reason.message).toContain("Saldo insuficiente");
    expect(await saldoNaPosicao(f.c, f.item.id, null)).toBe("0");
  }, 90000);

  it("10 envios com uma chave e 10 recebimentos simultâneos lançam uma saída e uma entrada", async () => {
    await f.lancar({ tipo: "ENTRADA", quantidade: "1" });
    const dados = f.dadosEnvio();
    const envios = await Promise.all(
      Array.from({ length: 10 }, () => enviarTransferencia(f.c, dados)),
    );
    expect(new Set(envios.map((x) => x.id)).size).toBe(1);
    const t = envios[0];
    const [linha] = await prisma.transferenciaItem.findMany({
      where: { empresaId: f.c.empresaId, transferenciaId: t.id },
    });
    const receber = () =>
      receberTransferencia(f.destino, {
        id: t.id,
        itens: [{ id: linha.id, quantidadeRecebida: "1" }],
      });
    const resultados = await Promise.allSettled(
      Array.from({ length: 10 }, receber),
    );
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of resultados)
      if (r.status === "rejected") expect(r.reason.status).toBe(409);
    expect(
      await prisma.movimentacao.count({
        where: { empresaId: f.c.empresaId, transferenciaId: t.id },
      }),
    ).toBe(2);
    expect(await saldoNaPosicao(f.destino, f.item.id, null)).toBe("1");
  }, 60000);
});
