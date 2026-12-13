import { prisma } from "@/server/db";
import { ehFormatoRegional, ehIdioma } from "@/lib/i18n/config";
import { AppError } from "@/lib/erros";

export async function salvarPreferencia(
  clerkId: string,
  dados: { idioma?: string; formatoRegional?: string },
) {
  if (dados.idioma && !ehIdioma(dados.idioma))
    throw new AppError("Idioma inválido.");
  if (dados.formatoRegional && !ehFormatoRegional(dados.formatoRegional))
    throw new AppError("Formato regional inválido.");
  return prisma.preferenciaUsuario.upsert({
    where: { clerkId },
    create: {
      clerkId,
      idioma: dados.idioma,
      formatoRegional: dados.formatoRegional,
    },
    update: {
      ...(dados.idioma ? { idioma: dados.idioma } : {}),
      ...(dados.formatoRegional ? { formatoRegional: dados.formatoRegional } : {}),
    },
  });
}
