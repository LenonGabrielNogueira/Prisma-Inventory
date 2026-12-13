export function lerNumeroEstrito(valor: string, locale = "pt-BR", maxCasas = 3): string | null {
  const s = valor.trim(); if (!s) return null;
  const partes = new Intl.NumberFormat(locale).formatToParts(12345.6);
  const decimal = partes.find(p => p.type === "decimal")?.value ?? ".";
  const grupo = partes.find(p => p.type === "group")?.value ?? ",";
  const d = decimal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), g = grupo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`^(?:\\d+|\\d{1,3}(?:${g}\\d{3})+)${maxCasas === 0 ? "" : `(?:${d}\\d{1,${maxCasas}})?`}$`);
  if (!re.test(s)) return null;
  return s.replaceAll(grupo, "").replace(decimal, ".");
}
export function formatarNumero(valor: number | string, locale = "pt-BR", maxCasas = 3) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: maxCasas }).format(Number(valor));
}
