"use server";

import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { ehIdioma, ehFormatoRegional } from "@/lib/i18n/config";
import { salvarPreferencia } from "@/server/services/preferencias";

export async function salvarIdioma(entrada: string) {
  if (!ehIdioma(entrada)) return { ok: false as const };
  const jar = await cookies();
  jar.set("idioma", entrada, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  const { userId } = await auth();
  if (userId) await salvarPreferencia(userId, { idioma: entrada });
  revalidatePath("/");
  return { ok: true as const };
}

export async function dispensarAvisoIdioma(idioma: string) {
  if (!ehIdioma(idioma)) return;
  const jar = await cookies();
  jar.set("idioma-aviso-dispensado", idioma, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function salvarPreferencias(entrada: {
  idioma: string;
  formatoRegional: string;
}) {
  if (!ehIdioma(entrada.idioma) || !ehFormatoRegional(entrada.formatoRegional))
    return { ok: false as const };
  const jar = await cookies();
  jar.set("idioma", entrada.idioma, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  const { userId } = await auth();
  if (userId)
    await salvarPreferencia(userId, entrada);
  revalidatePath("/");
  return { ok: true as const };
}
