import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { executarProgramacoes, reterAuditoria } from "@/inngest/functions/executar-programacoes";

const handlers = serve({
  client: inngest,
  functions: [executarProgramacoes, reterAuditoria],
});

function comConfiguracao(handler: typeof handlers.GET): typeof handlers.GET {
  return async (req, contexto) => {
    if (inngest.mode === "cloud" && !inngest.signingKey) {
      return Response.json(
        { erro: "A execução automática ainda não foi configurada." },
        { status: 503 },
      );
    }
    return handler(req, contexto);
  };
}

export const GET = comConfiguracao(handlers.GET);
export const POST = comConfiguracao(handlers.POST);
export const PUT = comConfiguracao(handlers.PUT);
