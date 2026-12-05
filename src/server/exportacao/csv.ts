export type Celula =
  string | number | Date | { toFixed(): string } | null | undefined;

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function formatarCelula(valor: Celula): string {
  if (valor == null) return "";
  if (typeof valor === "string") return valor;
  if (valor instanceof Date) return dataHora.format(valor).replace(",", "");
  return (typeof valor === "number" ? String(valor) : valor.toFixed()).replace(
    ".",
    ",",
  );
}

function campoCsv(valor: Celula) {
  const texto = formatarCelula(valor);
  const seguro =
    typeof valor === "string" && /^[=+\-@\t\r]/.test(texto)
      ? "'" + texto
      : texto;
  return /[;"\r\n]/.test(seguro)
    ? '"' + seguro.replaceAll('"', '""') + '"'
    : seguro;
}

export function gerarCsv(
  colunas: readonly string[],
  linhas: readonly (readonly Celula[])[],
) {
  return (
    "\uFEFF" +
    [colunas, ...linhas]
      .map((linha) => linha.map(campoCsv).join(";"))
      .join("\r\n") +
    "\r\n"
  );
}
