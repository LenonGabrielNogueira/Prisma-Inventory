import { cron } from "inngest";
import { inngest } from "@/inngest/client";
import { executarVencidas } from "@/server/services/programacoes-execucao";

export const executarProgramacoes = inngest.createFunction(
  { id: "executar-programacoes", triggers: [cron("*/15 * * * *")] },
  async ({ step }) => step.run("executar-vencidas", () => executarVencidas()),
);
