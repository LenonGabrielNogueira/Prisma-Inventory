import type { Recorrencia } from "@prisma/client";

export const FUSO_PROGRAMACAO = "America/Sao_Paulo";
const relogio = new Intl.DateTimeFormat("sv-SE", {
  timeZone: FUSO_PROGRAMACAO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function calendarioLocal(data: Date) {
  const local = new Date(relogio.format(data).replace(" ", "T") + "Z");
  local.setUTCMilliseconds(data.getUTCMilliseconds());
  return local;
}

function paraUtc(local: Date) {
  let instante = local;
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const diferenca = +local - +calendarioLocal(instante);
    if (!diferenca) return instante;
    instante = new Date(+instante + diferenca);
  }
  return instante;
}

export function lerDataProgramacao(valor: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) return null;
  const local = new Date(valor + ":00Z");
  if (!Number.isFinite(+local) || local.toISOString().slice(0, 16) !== valor)
    return null;
  const data = paraUtc(local);
  return campoDataProgramacao(data) === valor ? data : null;
}

export function campoDataProgramacao(data: Date) {
  return calendarioLocal(data).toISOString().slice(0, 16);
}

export function formatarDataProgramacao(data: Date | null, soData = false) {
  if (!data) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO_PROGRAMACAO,
    dateStyle: "short",
    ...(soData ? {} : { timeStyle: "short" }),
  }).format(data);
}

export function proximaOcorrencia(
  base: Date,
  recorrencia: Recorrencia,
  agora: Date,
  ancora = base,
): Date | null {
  if (recorrencia === "UNICA") return null;
  const origem = calendarioLocal(base);
  const atual = calendarioLocal(agora);
  const referencia = calendarioLocal(ancora);
  const dias = recorrencia === "SEMANAL" ? 7 : 14;
  const mensal = recorrencia === "MENSAL";
  const meses =
    (atual.getUTCFullYear() - origem.getUTCFullYear()) * 12 +
    atual.getUTCMonth() -
    origem.getUTCMonth();
  let ciclo = Math.max(
    1,
    mensal ? meses : Math.floor((+atual - +origem) / (dias * 86400000)),
  );

  for (; ; ciclo++) {
    const local = new Date(origem);
    if (mensal) {
      local.setUTCMonth(origem.getUTCMonth() + ciclo, 1);
      const ultimo = new Date(local);
      ultimo.setUTCMonth(local.getUTCMonth() + 1, 0);
      local.setUTCDate(Math.min(referencia.getUTCDate(), ultimo.getUTCDate()));
    } else {
      local.setUTCDate(origem.getUTCDate() + dias * ciclo);
    }
    local.setUTCHours(
      referencia.getUTCHours(),
      referencia.getUTCMinutes(),
      referencia.getUTCSeconds(),
      referencia.getUTCMilliseconds(),
    );
    const data = paraUtc(local);
    if (data > agora) return data;
  }
}
