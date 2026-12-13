"use server";
import { z } from "zod";
import { executarAcao } from "@/server/acoes";
import { anonimizarUsuario } from "@/server/services/privacidade";
export async function anonimizar(entrada: unknown){return executarAcao(z.object({usuarioId:z.string().min(1),confirmacao:z.string()}),entrada,(c,d)=>anonimizarUsuario(c,d.usuarioId,d.confirmacao));}
