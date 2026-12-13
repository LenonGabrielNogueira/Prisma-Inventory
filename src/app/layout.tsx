import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { enUS, ptBR } from "@clerk/localizations";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { auth } from "@clerk/nextjs/server";
import { cookies, headers } from "next/headers";
import { prisma } from "@/server/db";
import { detectarIdiomaNavegador } from "@/lib/i18n/resolver-idioma";
import { AvisoIdioma } from "@/components/layout/aviso-idioma";
import type { Idioma } from "@/lib/i18n/config";
import { Toaster } from "sonner";
import "./globals.css";
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("comum");
  return {
    title: { default: t("Marca"), template: `%s | ${t("Marca")}` },
    description: t("DescricaoApp"),
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, title: t("Marca"), statusBarStyle: "default" },
    icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
  };
}export const viewport: Viewport = {
  themeColor: "#047857",
  width: "device-width",
  initialScale: 1,
};
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [locale, messages, sessao, jar, cabecalhos] = await Promise.all([
    getLocale(), getMessages(), auth(), cookies(), headers(),
  ]);
  const preferencia = sessao.userId
    ? await prisma.preferenciaUsuario.findUnique({ where: { clerkId: sessao.userId }, select: { idioma: true } })
    : null;
  const candidato = !preferencia?.idioma && !jar.get("idioma")
    ? detectarIdiomaNavegador(cabecalhos.get("accept-language"))
    : undefined;
  const sugestao = candidato && candidato !== locale && jar.get("idioma-aviso-dispensado")?.value !== candidato
    ? candidato as Idioma
    : undefined;
  return (
    <ClerkProvider
      localization={locale === "en" ? enUS : ptBR}
      appearance={{
        elements: {
          userButtonTrigger: "min-h-11 min-w-11",
          organizationSwitcherTrigger: "min-h-11",
          formButtonPrimary: "min-h-11",
        },
      }}
    >
      <html lang={locale}>
        <body>
          <NextIntlClientProvider messages={messages}>
            {children}
            <footer className="border-t px-4 py-4 text-center text-sm text-slate-500"><a className="underline" href="/privacidade">Privacidade</a>{process.env.NEXT_PUBLIC_URL_TERMOS&&<> · <a className="underline" href={process.env.NEXT_PUBLIC_URL_TERMOS}>Termos</a></>}</footer>
            {sugestao && <AvisoIdioma idioma={sugestao} />}
            <Toaster richColors closeButton position="top-right" />
          </NextIntlClientProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
