import { describe, expect, it } from "vitest";
import { campoDataProgramacao, lerDataProgramacao, proximaOcorrencia } from "@/lib/recorrencia";
describe("recorrência em fuso da unidade",()=>{
 it("mantém 09:00 local através das mudanças de DST em Nova York",()=>{const base=lerDataProgramacao("2026-03-01T09:00","America/New_York")!;const n=proximaOcorrencia(base,"SEMANAL",new Date("2026-03-01T15:00:00Z"),base,"America/New_York")!;expect(campoDataProgramacao(n,"America/New_York")).toBe("2026-03-08T09:00");});
 it("resolve horário inexistente e repetido pelo primeiro instante",()=>{const gap=lerDataProgramacao("2026-03-08T02:30","America/New_York")!;expect(campoDataProgramacao(gap,"America/New_York")).toBe("2026-03-08T03:00");const fold=lerDataProgramacao("2026-11-01T01:30","America/New_York")!;expect(fold.toISOString()).toBe("2026-11-01T05:30:00.000Z");});
 it("mantém horários semanais em Berlim e São Paulo",()=>{for(const fuso of ["Europe/Berlin","America/Sao_Paulo"]){const base=lerDataProgramacao("2026-06-01T09:00",fuso)!;const n=proximaOcorrencia(base,"SEMANAL",base,base,fuso)!;expect(campoDataProgramacao(n,fuso)).toBe("2026-06-08T09:00");}});
});
