import { describe, expect, it } from "vitest";
import {
  campoDataProgramacao,
  lerDataProgramacao,
  proximaOcorrencia,
} from "@/lib/recorrencia";

const local = (s: string) => lerDataProgramacao(s)!;

describe("recorrência em São Paulo", () => {
  const base = local("2028-01-31T09:20");

  it("mantém o horário em ciclos semanais e quinzenais", () => {
    expect(
      campoDataProgramacao(proximaOcorrencia(base, "SEMANAL", base)!),
    ).toBe("2028-02-07T09:20");
    expect(
      campoDataProgramacao(proximaOcorrencia(base, "QUINZENAL", base)!),
    ).toBe("2028-02-14T09:20");
  });

  it("limita fevereiro e retoma o dia original em março", () => {
    const fevereiro = proximaOcorrencia(base, "MENSAL", base)!;
    expect(campoDataProgramacao(fevereiro)).toBe("2028-02-29T09:20");
    expect(
      campoDataProgramacao(
        proximaOcorrencia(fevereiro, "MENSAL", fevereiro, base)!,
      ),
    ).toBe("2028-03-31T09:20");
    const comum = local("2027-01-31T09:20");
    expect(
      campoDataProgramacao(proximaOcorrencia(comum, "MENSAL", comum)!),
    ).toBe("2027-02-28T09:20");
  });

  it("salta ocorrências vencidas e encerra ocorrências únicas", () => {
    const agora = local("2028-03-31T09:20");
    expect(
      campoDataProgramacao(proximaOcorrencia(base, "MENSAL", agora)!),
    ).toBe("2028-04-30T09:20");
    expect(
      campoDataProgramacao(proximaOcorrencia(base, "SEMANAL", agora)!),
    ).toBe("2028-04-03T09:20");
    expect(proximaOcorrencia(base, "UNICA", agora)).toBeNull();
  });

  it("mantém a hora local ao atravessar uma mudança histórica de fuso", () => {
    const antes = local("2018-10-30T09:20");
    expect(proximaOcorrencia(antes, "SEMANAL", antes)?.toISOString()).toBe(
      "2018-11-06T11:20:00.000Z",
    );
    expect(lerDataProgramacao("2027-02-29T09:20")).toBeNull();
  });
});
