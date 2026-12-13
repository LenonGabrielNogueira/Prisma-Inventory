export function fusosIana(): string[] { return Intl.supportedValuesOf("timeZone"); }
export function fusoValido(fuso: string): boolean { return fuso === "UTC" || fusosIana().includes(fuso); }
export function formatarData(data: Date, locale = "pt-BR", timeZone = "America/Sao_Paulo", soData = false) {
  return new Intl.DateTimeFormat(locale, { timeZone, dateStyle: "short", ...(soData ? {} : { timeStyle: "short" }) }).format(data);
}
