import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { getContexto } from "@/server/contexto";
import { listarUnidades } from "@/server/services/unidades";
import { getUnidadeAtual } from "@/server/unidade-atual";
import { NaoEncontrado } from "@/lib/erros";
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
  let atual: string | undefined;
  try {
    atual = (await getUnidadeAtual(c))?.unidadeId;
  } catch (e) {
    if (!(e instanceof NaoEncontrado)) throw e;
  }
  return (
    <>
      <Sidebar />
      <div className="lg:ml-60">
        <Header seletorUnidade={{ unidades, atual }} papel={c.papel} />
        <main
          id="conteudo"
          className="mx-auto max-w-7xl px-4 pb-12 pt-7 sm:px-8 max-lg:[overflow-wrap:anywhere]"
        >
          {children}
        </main>
      </div>
    </>
  );
}
