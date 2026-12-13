import { renderToBuffer } from "@react-pdf/renderer";
import { z } from "zod";
import { AppError, NaoEncontrado } from "@/lib/erros";
import type { ParametrosLista } from "@/lib/validacao/filtros-listas";
import { getContexto } from "@/server/contexto";
import { rotuloUsuario } from "@/lib/usuario-rotulos";
import { prisma } from "@/server/db";
import {
  dadosExportacao,
  definicoesExportacao,
  ehRecursoExportacao,
} from "@/server/exportacao/definicoes";
import { gerarCsv } from "@/server/exportacao/csv";
import { PdfTabela } from "@/server/exportacao/pdf-tabela";
import { obterEmpresa } from "@/server/services/empresas";
import { getUnidadeAtual } from "@/server/unidade-atual";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  req: Request,
  { params }: { params: Promise<{ recurso: string }> },
) {
  const { recurso } = await params;
  if (!ehRecursoExportacao(recurso))
    return Response.json(
      { erro: "Recurso de exportação não encontrado." },
      { status: 404 },
    );
  const busca = new URL(req.url).searchParams;
  const formato = z.enum(["pdf", "csv"]).safeParse(busca.get("formato"));
  if (!formato.success)
    return Response.json(
      { erro: "Selecione o formato PDF ou CSV." },
      { status: 400 },
    );
  try {
    const contexto = await getContexto();
    const unidade = definicoesExportacao[recurso].porUnidade
      ? await getUnidadeAtual(contexto)
      : null;
    const query: ParametrosLista = Object.fromEntries(
      [...new Set(busca.keys())].map((chave) => {
        const valores = busca.getAll(chave);
        return [chave, valores.length === 1 ? valores[0] : valores];
      }),
    );
    const dados = await dadosExportacao(recurso, formato.data, {
      contexto,
      unidade,
      query,
    });
    const headers = {
      "Content-Disposition": `attachment; filename="${recurso}.${formato.data}"`,
      "Cache-Control": "private, no-store",
    };
    if (formato.data === "csv")
      return new Response(gerarCsv(dados.colunas, dados.linhas, contexto.formatoRegional ?? contexto.idioma ?? "pt-BR", contexto.fusoHorario ?? "UTC"), {
        headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" },
      });
    const [empresa, usuario, filial] = await Promise.all([
      obterEmpresa(contexto),
      prisma.usuario.findFirst({
        where: {
          id: contexto.usuarioId,
          empresaId: contexto.empresaId,
          removidoEm: null,
        },
        select: { nome: true, clerkId: true },
      }),
      unidade &&
        prisma.unidade.findFirst({
          where: {
            id: unidade.unidadeId,
            empresaId: contexto.empresaId,
            ativa: true,
          },
          select: { nome: true },
        }),
    ]);
    if (!usuario || (unidade && !filial)) throw new NaoEncontrado();
    const pdf = await renderToBuffer(
      PdfTabela({
        ...dados,
        empresa: empresa.nome,
        unidade: filial?.nome ?? "Todas as unidades",
        usuario: rotuloUsuario(usuario),
        filtros: dados.filtros ?? "Sem filtros",
        data: new Date(),
        locale: contexto.formatoRegional ?? contexto.idioma,
        timeZone: contexto.fusoHorario,
      }),
    );
    return new Response(new Uint8Array(pdf), {
      headers: { ...headers, "Content-Type": "application/pdf" },
    });
  } catch (e) {
    if (formato.data === "pdf" || !(e instanceof AppError))
      console.error("Falha na exportação:", e);
    return Response.json(
      {
        erro:
          e instanceof AppError && e.status === 400
            ? e.message
            : "Não foi possível exportar a lista.",
      },
      {
        status: e instanceof AppError ? e.status : 500,
      },
    );
  }
}
