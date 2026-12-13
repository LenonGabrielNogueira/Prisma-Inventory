import { notFound } from "next/navigation";
import { getContexto } from "@/server/contexto";
import { prisma } from "@/server/db";
import { ConfigRegionalForm } from "@/components/regional/config-regional-form";
export default async function Regional(){const c=await getContexto();if(c.papel!=="ADMIN")notFound();const e=await prisma.empresa.findUniqueOrThrow({where:{id:c.empresaId},select:{idiomaPadrao:true,moeda:true}});const temValores=!!(await prisma.item.findFirst({where:{empresaId:c.empresaId,valorUnitario:{not:null}},select:{id:true}}));return <><h1 className="text-2xl font-bold">Configuração regional</h1><p className="subtitulo">A moeda altera apenas a forma de exibição; os valores cadastrados não são convertidos.</p><ConfigRegionalForm idioma={e.idiomaPadrao} moeda={e.moeda} temValores={temValores}/></>}
