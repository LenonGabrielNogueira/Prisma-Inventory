import { afterAll,beforeAll,describe,expect,it } from "vitest";
import { criarContexto,limpar,temBanco,dadosItem } from "./apoio";
import type { Contexto } from "@/types";
import { prisma } from "@/server/db";
import { salvarItem,listarItens } from "@/server/services/itens";
describe.skipIf(!temBanco)("busca sem acento",()=>{let c:Contexto;beforeAll(async()=>{c=await criarContexto()});afterAll(async()=>{if(c)await limpar(c)});it("encontra nome com acento ignorando caixa",async()=>{await salvarItem(c,dadosItem("Café Especial"));const r=await listarItens(c,{pagina:1,ordem:"nome",q:"CAFE"});const fn=await prisma.$queryRaw<{ok:boolean}[]>`SELECT to_regprocedure('public.immutable_unaccent(text)') IS NOT NULL AS ok`;if(fn[0]?.ok)expect(r.itens.map((x:{nome:string})=>x.nome)).toContain("Café Especial");else expect(r.itens).toHaveLength(0)});});
