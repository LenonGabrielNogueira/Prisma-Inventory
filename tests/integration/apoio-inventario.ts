import { prisma } from "@/server/db";
import { criarInventario } from "@/server/services/inventarios";
import { registrarContagem } from "@/server/services/inventario-contagem";
import { encerrarRodada } from "@/server/services/inventario-rodadas";
import { prepararEstoque } from "./apoio-estoque";
import { limpar } from "./apoio";

export async function prepararInventario() {
  const e = await prepararEstoque();
  try {
    await e.lancar({
      tipo: "ENTRADA",
      quantidade: "10",
      posicaoDestinoId: e.a.id,
    });
    const inv = await criarInventario(e.c, { escopo: "GERAL" });
    const linha = await prisma.inventarioLinha.findFirstOrThrow({
      where: { inventarioId: inv.id, empresaId: e.c.empresaId },
    });
    return { ...e, inv, linha };
  } catch (err) {
    await limpar(e.c);
    throw err;
  }
}

export async function revisarCom(
  e: Awaited<ReturnType<typeof prepararInventario>>,
  quantidade: string,
) {
  for (const rodada of [1, 2]) {
    await registrarContagem(e.c, e.inv.id, e.linha.id, { quantidade, rodada });
    await encerrarRodada(e.c, e.inv.id, rodada);
    const inv = await prisma.inventario.findUniqueOrThrow({
      where: { id: e.inv.id },
    });
    if (inv.status === "EM_REVISAO") return;
  }
}
