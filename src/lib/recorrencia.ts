import type { Recorrencia } from "@prisma/client";
import { formatarData } from "@/lib/i18n/fuso";

function partes(data: Date, fuso: string) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(data);
  return Object.fromEntries(p.map(x => [x.type, Number(x.value)]));
}
function calendarioLocal(data: Date, fuso: string) {
  const p = partes(data, fuso);
  return new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, data.getUTCMilliseconds()));
}
function paraUtc(local: Date, fuso: string) {
  const alvo = +local;
  // Fold: escolhe o primeiro instante; gap: avança ao primeiro horário civil válido.
  const offsets = new Set<number>();
  for (let t=alvo-36*3600000; t<=alvo+36*3600000; t+=3*3600000) {
    const p=partes(new Date(t),fuso);
    offsets.add(Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-t);
  }
  const resolver = (civil: number) => {
    const [y,m,d,h,min] = [new Date(civil).getUTCFullYear(),new Date(civil).getUTCMonth()+1,new Date(civil).getUTCDate(),new Date(civil).getUTCHours(),new Date(civil).getUTCMinutes()];
    const candidatos: number[]=[];
    for (const offset of offsets) { const instante=civil-offset, p=partes(new Date(instante),fuso); if(p.year===y&&p.month===m&&p.day===d&&p.hour===h&&p.minute===min)candidatos.push(instante); }
    return candidatos.length ? Math.min(...candidatos) : null;
  };
  let instante=resolver(alvo);
  if (instante===null) for(let m=1;m<=180 && instante===null;m++) instante=resolver(alvo+m*60000);
  if(instante!==null) return new Date(instante+local.getUTCSeconds()*1000+local.getUTCMilliseconds());
  throw new RangeError(`Não foi possível resolver horário no fuso ${fuso}`);
}
export function lerDataProgramacao(valor: string, fuso = "America/Sao_Paulo") {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) return null;
  const local = new Date(valor + ":00Z");
  if (!Number.isFinite(+local) || local.toISOString().slice(0,16)!==valor) return null;
  try { return paraUtc(local,fuso); } catch { return null; }
}
export function campoDataProgramacao(data: Date, fuso = "America/Sao_Paulo") { return calendarioLocal(data,fuso).toISOString().slice(0,16); }
export function formatarDataProgramacao(data: Date | null, soData = false, fuso = "America/Sao_Paulo", locale = "pt-BR") { return data ? formatarData(data, locale, fuso, soData) : "—"; }
export function proximaOcorrencia(base: Date, recorrencia: Recorrencia, agora: Date, ancora = base, fuso = "America/Sao_Paulo"): Date | null {
  if (recorrencia === "UNICA") return null;
  const origem=calendarioLocal(base,fuso), atual=calendarioLocal(agora,fuso), referencia=calendarioLocal(ancora,fuso);
  const dias=recorrencia==="SEMANAL"?7:14, mensal=recorrencia==="MENSAL";
  const meses=(atual.getUTCFullYear()-origem.getUTCFullYear())*12+atual.getUTCMonth()-origem.getUTCMonth();
  let ciclo=Math.max(1,mensal?meses:Math.floor((+atual-+origem)/(dias*86400000)));
  for (; ; ciclo++) {
    const local=new Date(origem);
    if (mensal) { local.setUTCMonth(origem.getUTCMonth()+ciclo,1); const ultimo=new Date(local); ultimo.setUTCMonth(local.getUTCMonth()+1,0); local.setUTCDate(Math.min(referencia.getUTCDate(),ultimo.getUTCDate())); }
    else local.setUTCDate(origem.getUTCDate()+dias*ciclo);
    local.setUTCHours(referencia.getUTCHours(),referencia.getUTCMinutes(),0,0);
    const data=paraUtc(local,fuso); if (data>agora) return data;
  }
}
