import { createHash, randomUUID } from "node:crypto";
import { prisma } from "@/server/db";
import { exigirPapel } from "@/server/permissoes";
import { registrarAuditoria } from "@/server/seguranca/auditoria";
import { NaoEncontrado, AppError } from "@/lib/erros";
import type { Contexto } from "@/types";

export async function exportarDadosUsuario(c: Contexto, usuarioId = c.usuarioId) {
  if (usuarioId !== c.usuarioId) exigirPapel(c, ["ADMIN"]);
  const u = await prisma.usuario.findFirst({ where: { id: usuarioId, empresaId: c.empresaId }, select: { id:true, papel:true, anonimizadoEm:true, unidadesVinculadas:{where:{empresaId:c.empresaId},select:{unidade:{select:{id:true,nome:true}}}}, movimentacoes:{where:{empresaId:c.empresaId},orderBy:{criadoEm:"desc"},take:5000,select:{id:true,tipo:true,quantidade:true,criadoEm:true,item:{select:{codigoInterno:true,nome:true,unidadeMedida:true}},unidade:{select:{nome:true}}}}, eventosAuditoria:{where:{empresaId:c.empresaId},orderBy:{criadoEm:"desc"},take:5000,select:{id:true,acao:true,entidade:true,entidadeId:true,resumo:true,criadoEm:true,unidade:{select:{nome:true}}}} } });
  if (!u) throw new NaoEncontrado("Usuário não encontrado.");
  const usuario = await prisma.usuario.findUnique({ where: { id: u.id }, select: { clerkId: true } });
  const preferencia = usuario ? await prisma.preferenciaUsuario.findUnique({ where: { clerkId: usuario.clerkId }, select: { idioma: true, formatoRegional: true, atualizadoEm: true } }) : null;
  return { exportadoEm: new Date().toISOString(), preferencia, papel:u.papel, anonimizadoEm:u.anonimizadoEm, unidades:u.unidadesVinculadas.map(x=>x.unidade), movimentacoes:u.movimentacoes, auditoria:u.eventosAuditoria.slice(0, Math.max(0,5000-u.movimentacoes.length)) };
}
export async function listarUsuariosPrivacidade(c: Contexto) {
  exigirPapel(c,["ADMIN"]);
  return prisma.usuario.findMany({where:{empresaId:c.empresaId,removidoEm:null},select:{id:true,nome:true,papel:true,anonimizadoEm:true},orderBy:[{nome:"asc"},{id:"asc"}]});
}
export async function anonimizarUsuario(c: Contexto, usuarioId: string, confirmacao: string) {
  exigirPapel(c,["ADMIN"]);
  if(usuarioId===c.usuarioId) throw new AppError("Não é possível anonimizar sua própria conta.");
  if(confirmacao!=="ANONIMIZAR") throw new AppError("Digite ANONIMIZAR para confirmar.");
  await prisma.$transaction(async tx=>{
    const u=await tx.usuario.findFirst({where:{id:usuarioId,empresaId:c.empresaId},select:{id:true,clerkId:true,anonimizadoEm:true}});
    if(!u) throw new NaoEncontrado("Usuário não encontrado.");
    if(u.anonimizadoEm) throw new AppError("Este usuário já foi anonimizado.");
    await tx.usuarioUnidade.deleteMany({where:{empresaId:c.empresaId,usuarioId:u.id}});
    await tx.preferenciaUsuario.deleteMany({where:{clerkId:u.clerkId}});
    await tx.usuario.update({where:{id:u.id},data:{clerkId:`anonimo_${randomUUID()}`,anonimizadoEm:new Date(),nome:null}});
    await registrarAuditoria(tx,c,{acao:"ANONIMIZACAO_USUARIO",entidade:"Usuario",entidadeId:u.id,resumo:"Usuário anonimizado; referências do livro-razão preservadas.",detalhe:{clerkIdHash:createHash("sha256").update(u.clerkId).digest("hex")}});
  });
}
