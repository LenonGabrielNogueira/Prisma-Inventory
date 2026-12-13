import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { getContexto } from "@/server/contexto";
import { listarUnidades } from "@/server/services/unidades";
import { getUnidadeAtual } from "@/server/unidade-atual";
import { NaoEncontrado } from "@/lib/erros";
import { prisma } from "@/server/db";
import { BannerConfigRegional } from "@/components/regional/banner-config-regional";
export const dynamic = "force-dynamic";
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { orgId } = await auth();
  if (!orgId) redirect("/selecionar-empresa");
  const c = await getContexto();
  const unidades = (await listarUnidades(c)).filter((u) => u.ativa);
  const regionalPendente = c.papel === "ADMIN" && !!(await prisma.empresa.findFirst({where:{id:c.empresaId,configuracaoRegionalConfirmadaEm:null},select:{id:true}}));
  let atual: string | undefined;
  try {
    atual = (await getUnidadeAtual(c))?.unidadeId;
  } catch (e) {
    if (!(e instanceof NaoEncontrado)) throw e;
  }
  if (!atual)
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-2xl font-semibold">Nenhuma unidade disponível</h1>
        <p className="mt-3 text-slate-600">
          Você ainda não tem acesso a nenhuma unidade. Peça a um administrador.
        </p>
      </main>
    );
  return (
    <>
      <Sidebar papel={c.papel} />
      <div className="lg:ml-60">
        <Header seletorUnidade={{ unidades, atual }} papel={c.papel} />
        <main
          id="conteudo"
          className="mx-auto max-w-7xl px-4 pb-12 pt-7 sm:px-8 max-lg:[overflow-wrap:anywhere]"
        >
          {regionalPendente && <div className="mb-5"><BannerConfigRegional /></div>}
          {children}
        </main>
      </div>
    </>
  );
}
