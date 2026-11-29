import { AppError } from "@/lib/erros";
import {
  idInventarioSchema,
  validarInventario,
} from "@/lib/validacao/inventario";
import { contextoLocalizacao } from "@/server/tela-localizacao";
import { gerarRelatorioInventario } from "@/server/services/pdfs";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const id = validarInventario(idInventarioSchema, (await params).id);
    const pdf = await gerarRelatorioInventario(await contextoLocalizacao(), id);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="relatorio-inventario.pdf"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    console.error("Falha ao gerar relatório de inventário:", e);
    return Response.json(
      { erro: "Não foi possível gerar o PDF." },
      { status: e instanceof AppError ? e.status : 500 },
    );
  }
}
