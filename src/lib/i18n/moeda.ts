export const MOEDAS_SUPORTADAS = ["BRL", "USD", "EUR", "GBP", "CAD", "MXN", "CHF"] as const;
export type Moeda = (typeof MOEDAS_SUPORTADAS)[number];
export function ehMoeda(v: string): v is Moeda { return (MOEDAS_SUPORTADAS as readonly string[]).includes(v); }
export function formatarMoeda(valor: number | string, moeda: string, locale = "pt-BR") {
  return new Intl.NumberFormat(locale, { style: "currency", currency: ehMoeda(moeda) ? moeda : "BRL" }).format(Number(valor));
}
