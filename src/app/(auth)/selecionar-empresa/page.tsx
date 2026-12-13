import { OrganizationList } from "@clerk/nextjs";
import { getTranslations } from "next-intl/server";
import { SeletorIdioma } from "@/components/layout/seletor-idioma";
export default async function SelecionarEmpresa({
  searchParams,
}: {
  searchParams: Promise<{ retorno?: string }>;
}) {
  const { retorno } = await searchParams;
  const t = await getTranslations("auth");
  const destino =
    retorno && /^\/q\/[A-Za-z0-9_-]{22}$/.test(retorno)
      ? retorno
      : "/dashboard";
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center gap-6 p-4">
      <div className="absolute right-4 top-4"><SeletorIdioma /></div>
      <h1>{t("SelecionarEmpresa")}</h1>
      <OrganizationList
        hidePersonal
        afterSelectOrganizationUrl={destino}
        afterCreateOrganizationUrl={destino}
      />
    </main>
  );
}
