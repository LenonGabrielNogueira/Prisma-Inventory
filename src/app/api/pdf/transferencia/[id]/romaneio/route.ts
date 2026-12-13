import { renderToBuffer } from "@react-pdf/renderer";
import { RomaneioTransferenciaPdf } from "@/components/pdf/romaneio-transferencia-pdf";
import { AppError } from "@/lib/erros";
import { getContexto } from "@/server/contexto";
import { exigirPapel } from "@/server/permissoes";
import { obterEmpresa } from "@/server/services/empresas";
import { obterTransferencia } from "@/server/services/transferencias";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const c = await getContexto();
    exigirPapel(c, ["ADMIN", "GERENTE", "ESTOQUISTA"]);
    const { id } = await params;
    const [transferencia, empresa] = await Promise.all([
      obterTransferencia(c, id),
      obterEmpresa(c),
    ]);
    const pdf = await renderToBuffer(
      RomaneioTransferenciaPdf({ transferencia, empresa: empresa.nome, locale:c.formatoRegional ?? c.idioma, timeZone:c.fusoHorario }),
    );
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="romaneio-${transferencia.codigo}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    console.error("Falha ao gerar romaneio de transferência:", e);
    return Response.json(
      { erro: "Não foi possível gerar o romaneio." },
      { status: e instanceof AppError ? e.status : 500 },
    );
  }
}
