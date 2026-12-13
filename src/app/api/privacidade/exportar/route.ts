import { NextResponse } from "next/server";
import { getContexto } from "@/server/contexto";
import { exportarDadosUsuario } from "@/server/services/privacidade";
export async function GET(request: Request) { try { const c=await getContexto(); const id=new URL(request.url).searchParams.get("usuarioId") ?? c.usuarioId; const dados=await exportarDadosUsuario(c,id); return new NextResponse(JSON.stringify(dados,null,2),{headers:{"content-type":"application/json; charset=utf-8","content-disposition":"attachment; filename=meus-dados.json","cache-control":"no-store"}}); } catch { return NextResponse.json({erro:"Não foi possível exportar os dados."},{status:403}); } }
