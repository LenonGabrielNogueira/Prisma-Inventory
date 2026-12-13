import { filtroUnidade } from "./localizacoes";
import { validarUnidade } from "./unidades";
import { prisma } from "@/server/db";
import { Prisma } from "@prisma/client";
import type { Contexto, ContextoUnidade } from "@/types";
import type { z } from "zod";
import type { filtrosSchema, itemSchema } from "@/lib/validacao/item";
import { exigirPapel } from "@/server/permissoes";
import { ConflitoDeDados, NaoEncontrado } from "@/lib/erros";
import { gerarCodigoInterno } from "@/lib/codigo-interno";
import { ehUnidadeCatalogada } from "@/lib/i18n/unidades-medida";
export async function listarItens(
  c: Contexto,
  filtro: z.infer<typeof filtrosSchema>,
  limite = 20,
) {
  let idsBusca: string[] | undefined;
  if (filtro.q) {
    try {
      const encontrados = await prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Item" WHERE "empresaId" = ${c.empresaId} AND "deletadoEm" IS NULL
          AND public.immutable_unaccent(lower(nome)) LIKE public.immutable_unaccent(lower(${`%${filtro.q}%`}))
        ORDER BY public.immutable_unaccent(lower(nome)), id LIMIT 5000`;
      idsBusca = encontrados.map((x) => x.id);
    } catch { /* Banco sem unaccent: mantém busca case-insensitive existente. */ }
  }
  const where = {
    empresaId: c.empresaId,
    deletadoEm: null,
    altoValor: filtro.altoValor ? filtro.altoValor === "sim" : undefined,
    ...(filtro.categoriaId ? { categoriaId: filtro.categoriaId } : {}),
    ...(filtro.q
      ? idsBusca ? { id: { in: idsBusca } } : { nome: { contains: filtro.q, mode: "insensitive" as const } }
      : {}),
  };
  const [itens, total] = await Promise.all([
    (async()=>{
      const temIcu = await prisma.$queryRaw<{ existe: boolean }[]>`SELECT EXISTS(SELECT 1 FROM pg_collation WHERE collname='und-x-icu' AND collprovider='i') AS existe`;
      const termos: Prisma.Sql[] = [Prisma.sql`"empresaId"=${c.empresaId}`, Prisma.sql`"deletadoEm" IS NULL`];
      if(filtro.altoValor) termos.push(Prisma.sql`"altoValor"=${filtro.altoValor === "sim"}`);
      if(filtro.categoriaId) termos.push(Prisma.sql`"categoriaId"=${filtro.categoriaId}`);
      if(filtro.q) termos.push(idsBusca ? idsBusca.length ? Prisma.sql`id IN (${Prisma.join(idsBusca)})` : Prisma.sql`FALSE` : Prisma.sql`nome ILIKE ${`%${filtro.q}%`}`);
      const filtroSql=Prisma.join(termos," AND ");
      if(temIcu[0]?.existe && filtro.ordem !== "data") {
        const ordens=await prisma.$queryRaw<{id:string}[]>`SELECT id FROM "Item" WHERE ${filtroSql} ORDER BY nome COLLATE "und-x-icu", id LIMIT ${limite} OFFSET ${(filtro.pagina-1)*limite}`;
        const registros=await prisma.item.findMany({where:{...where,id:{in:ordens.map(x=>x.id)}},include:{categoria:{where:{empresaId:c.empresaId,deletadoEm:null}}}});
        const porId=new Map(registros.map(x=>[x.id,x]));
        return ordens.map(x=>porId.get(x.id)!).filter(Boolean);
      }
      const pagina=await prisma.item.findMany({
      where,
      include: {
        categoria: { where: { empresaId: c.empresaId, deletadoEm: null } },
      },
      orderBy:
        filtro.ordem === "data"
          ? [{ criadoEm: "desc" }, { id: "asc" }]
          : [{ nome: "asc" }, { id: "asc" }],
      skip: (filtro.pagina - 1) * limite,
      take: limite,
      });
      if(filtro.ordem !== "data") pagina.sort((a,b)=>new Intl.Collator(c.formatoRegional ?? c.idioma ?? "pt-BR",{sensitivity:"base",numeric:true}).compare(a.nome,b.nome)||a.id.localeCompare(b.id));
      return pagina;
    })(),
    prisma.item.count({ where }),
  ]);
  return { itens, total };
}
export async function obterItem(c: Contexto, id: string) {
  const item = await prisma.item.findFirst({
    where: { id, empresaId: c.empresaId, deletadoEm: null },
    include: {
      categoria: { where: { empresaId: c.empresaId, deletadoEm: null } },
      codigosBarras: {
        where: { empresaId: c.empresaId },
        orderBy: { criadoEm: "asc" },
      },
    },
  });
  if (!item) throw new NaoEncontrado();
  return item;
}
export async function salvarItem(
  c: Contexto,
  dados: z.infer<typeof itemSchema>,
  id?: string,
) {
  exigirPapel(c);
  if (!ehUnidadeCatalogada(dados.unidadeMedida))
    throw new ConflitoDeDados("Selecione uma unidade de medida do catálogo.");
  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Empresa" WHERE id = ${c.empresaId} FOR UPDATE`;
      if (
        id &&
        !(await tx.item.findFirst({
          where: { id, empresaId: c.empresaId, deletadoEm: null },
        }))
      )
        throw new NaoEncontrado();
      if (
        dados.categoriaId &&
        !(await tx.categoria.findFirst({
          where: {
            id: dados.categoriaId,
            empresaId: c.empresaId,
            deletadoEm: null,
          },
        }))
      )
        throw new NaoEncontrado("Categoria não encontrada.");
      const data = {
        nome: dados.nome,
        descricao: dados.descricao,
        unidadeMedida: dados.unidadeMedida,
        altoValor: dados.altoValor,
        ativo: dados.ativo,
        categoriaId: dados.categoriaId || null,
        imagemUrl: dados.imagemUrl || null,
        valorUnitario: dados.valorUnitario
          ? dados.valorUnitario
          : null,
      };
      return id
        ? tx.item.update({ where: { id, empresaId: c.empresaId }, data })
        : tx.item.create({
            data: {
              ...data,
              empresaId: c.empresaId,
              codigoInterno: await gerarCodigoInterno(tx, c.empresaId),
            },
          });
    },
    { maxWait: 60000, timeout: 15000 },
  );
}
export async function excluirItem(c: Contexto, id: string) {
  exigirPapel(c);
  return prisma.$transaction(async (tx) => {
    const bloqueado = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Item" WHERE id = ${id} AND "empresaId" = ${c.empresaId}
        AND "deletadoEm" IS NULL FOR NO KEY UPDATE`;
    if (!bloqueado.length) throw new NaoEncontrado();
    const [transito] = await tx.$queryRaw<{ id: string }[]>`
      SELECT l.id FROM "TransferenciaItem" l
      JOIN "Transferencia" t ON t.id = l."transferenciaId" AND t."empresaId" = l."empresaId"
      WHERE l."empresaId" = ${c.empresaId} AND l."itemId" = ${id}
        AND (t.status = 'EM_TRANSITO' OR (t.status = 'COM_DIVERGENCIA'
          AND l."quantidadeEnviada" > COALESCE(l."quantidadeRecebida", 0) + l."quantidadePerdida" + l."quantidadeDevolvida"))
      LIMIT 1`;
    if (transito)
      throw new ConflitoDeDados(
        "O item tem quantidade em trânsito em uma transferência.",
      );
    const saldo = await tx.saldo.findFirst({
      where: { empresaId: c.empresaId, itemId: id, quantidade: { gt: 0 } },
      select: {
        unidade: { select: { nome: true } },
        posicao: { select: { codigo: true } },
        quantidade: true,
      },
      orderBy: [{ unidadeId: "asc" }, { posicaoId: "asc" }],
    });
    if (saldo)
      throw new ConflitoDeDados(
        `O item tem saldo de ${saldo.quantidade.toFixed()} em ${saldo.unidade.nome} · ${saldo.posicao?.codigo ?? "Sem posição"}.`,
      );
    const r = await tx.item.updateMany({
      where: { id, empresaId: c.empresaId, deletadoEm: null },
      data: { deletadoEm: new Date(), ativo: false },
    });
    if (!r.count) throw new NaoEncontrado();
    await tx.itemPosicao.deleteMany({
      where: { empresaId: c.empresaId, itemId: id },
    });
  });
}

export async function ultimasContagens(c: ContextoUnidade, ids: string[]) {
  exigirPapel(c);
  await validarUnidade(c, c.unidadeId);
  if (ids.length === 0)
    return new Map<
      string,
      { confirmadaEm: Date; divergencia: string | null }
    >();
  const base = filtroUnidade(c);
  const linhas = await prisma.$queryRaw<
    { itemId: string; confirmadaEm: Date; divergencia: string | null }[]
  >`
    SELECT DISTINCT ON (l."itemId") l."itemId", COALESCE(l."confirmadaEm", l."atualizadoEm") AS "confirmadaEm",
      l.divergencia::text
    FROM "InventarioLinha" l
    JOIN "Inventario" i ON i.id = l."inventarioId" AND i."empresaId" = l."empresaId"
    WHERE l."empresaId" = ${base.empresaId} AND i."unidadeId" = ${base.unidadeId}
      AND l.status = 'CONFIRMADA' AND l."itemId" IN (SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb))
    ORDER BY l."itemId", "confirmadaEm" DESC, l.id DESC`;
  return new Map(linhas.map(({ itemId, ...contagem }) => [itemId, contagem]));
}
