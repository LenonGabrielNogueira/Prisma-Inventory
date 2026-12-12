import { cron } from "inngest";
import { inngest } from "@/inngest/client";
import { executarVencidas } from "@/server/services/programacoes-execucao";
import { removerAuditoriaVencida } from "@/server/services/auditoria";

export const executarProgramacoes = inngest.createFunction(
  { id: "executar-programacoes", triggers: [cron("*/15 * * * *")] },
  async ({ step }) => step.run("executar-vencidas", () => executarVencidas()),
);

export const reterAuditoria = inngest.createFunction(
  { id: "reter-auditoria", triggers: [cron("0 4 * * *")] },
  async ({ step }) =>
    step.run("remover-eventos-vencidos", () => removerAuditoriaVencida()),
);
