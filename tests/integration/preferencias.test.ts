import { expect, it } from "vitest";
import { prisma } from "@/server/db";
import { salvarPreferencia } from "@/server/services/preferencias";
import { criarContexto, limpar, temBanco } from "./apoio";

it.skipIf(!temBanco)("salva preferência global de idioma e formato e rejeita valores inválidos", async () => {
  const c = await criarContexto();
  const usuario = await prisma.usuario.findUniqueOrThrow({ where: { id: c.usuarioId } });
  try {
    await salvarPreferencia(usuario.clerkId, { idioma: "en", formatoRegional: "en-GB" });
    expect(await prisma.preferenciaUsuario.findUnique({ where: { clerkId: usuario.clerkId } })).toMatchObject({
      idioma: "en",
      formatoRegional: "en-GB",
    });
    await expect(salvarPreferencia(usuario.clerkId, { idioma: "fr" })).rejects.toMatchObject({ status: 400 });
    await expect(salvarPreferencia(usuario.clerkId, { formatoRegional: "fr-CA" })).rejects.toMatchObject({ status: 400 });
  } finally {
    await prisma.preferenciaUsuario.deleteMany({ where: { clerkId: usuario.clerkId } });
    await limpar(c);
  }
});
