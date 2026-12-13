import { notFound } from "next/navigation";
import { getContexto } from "@/server/contexto";
import { listarUsuariosPrivacidade } from "@/server/services/privacidade";
import { AnonimizarUsuarioDialog } from "@/components/privacidade/anonimizar-usuario-dialog";
export default async function Usuarios(){const c=await getContexto();if(c.papel!=="ADMIN")notFound();const usuarios=await listarUsuariosPrivacidade(c);return <><h1 className="text-2xl font-bold">Usuários</h1><p className="subtitulo">A anonimização não remove o membro da organização Clerk nem os registros do livro-razão.</p><div className="mt-5 space-y-4">{usuarios.map(u=><article className="rounded-xl border bg-white p-4" key={u.id}><h2 className="font-semibold">{u.anonimizadoEm?"Usuário removido":u.nome??"Membro"} · {u.papel}</h2><div className="mt-3">{!u.anonimizadoEm&&<AnonimizarUsuarioDialog usuarioId={u.id} nome={u.nome??"usuário"}/>}</div></article>)}</div></>}
