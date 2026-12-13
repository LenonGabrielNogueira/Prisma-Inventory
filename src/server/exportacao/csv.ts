export type Celula =
  string | number | Date | { toFixed(): string } | null | undefined;

export function formatarCelula(valor: Celula, locale = "pt-BR", timeZone = "UTC"): string {
  if (valor == null) return "";
  if (typeof valor === "string") return valor;
  if (valor instanceof Date) return new Intl.DateTimeFormat(locale, { timeZone, dateStyle:"short", timeStyle:"short" }).format(valor).replace(",", "");
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(typeof valor === "number" ? valor : Number(valor.toFixed()));
}

function campoCsv(valor: Celula, locale: string, timeZone: string, separador: string) {
  const texto = formatarCelula(valor, locale, timeZone);
  const seguro =
    typeof valor === "string" && /^[=+\-@\t\r]/.test(texto)
      ? "'" + texto
      : texto;
  return new RegExp(`[${separador === "," ? "," : ";"}"\\r\\n]`).test(seguro)
    ? '"' + seguro.replaceAll('"', '""') + '"'
    : seguro;
}

export function gerarCsv(
  colunas: readonly string[],
  linhas: readonly (readonly Celula[])[],
  locale = "pt-BR",
  timeZone = "UTC",
) {
  const separador = locale.toLowerCase().startsWith("en") ? "," : ";";
  return (
    "\uFEFF" +
    [colunas, ...linhas]
      .map((linha) => linha.map((valor) => campoCsv(valor, locale, timeZone, separador)).join(separador))
      .join("\r\n") +
    "\r\n"
  );
}
