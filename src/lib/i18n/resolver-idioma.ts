import {
  ehFormatoRegional,
  ehIdioma,
  type FormatoRegional,
  type Idioma,
} from "./config";

type Entrada = {
  preferencia?: { idioma?: string | null; formatoRegional?: string | null } | null;
  cookie?: string | null;
  acceptLanguage?: string | null;
  padraoEmpresa?: string | null;
};
type IdiomaDetectado = { idioma: Idioma; formatoRegional?: FormatoRegional };

function faixas(header?: string | null): string[] {
  return (header ?? "")
    .split(",")
    .map((parte, indice) => {
      const [tag, ...params] = parte.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      const peso = q ? Number(q.trim().slice(2)) : 1;
      return { tag, peso: Number.isFinite(peso) ? peso : 0, indice };
    })
    .filter((x) => x.peso > 0 && x.tag)
    .sort((a, b) => b.peso - a.peso || a.indice - b.indice)
    .map((x) => x.tag);
}

function idiomaDaTag(tag: string): IdiomaDetectado | undefined {
  try {
    const [canonico] = Intl.getCanonicalLocales(tag);
    if (!canonico) return;
    const locale = new Intl.Locale(canonico);
    if (locale.language === "pt")
      return { idioma: "pt-BR", formatoRegional: "pt-BR" };
    if (locale.language === "en") {
      const regiao = locale.region;
      return {
        idioma: "en",
        ...(ehFormatoRegional(`en-${regiao}`) ? { formatoRegional: `en-${regiao}` as FormatoRegional } : {}),
      };
    }
    return;
  } catch {
    return;
  }
}

function regiaoDoNavegador(header?: string | null) {
  for (const tag of faixas(header)) {
    try {
      const [canonico] = Intl.getCanonicalLocales(tag);
      if (!canonico) continue;
      const locale = new Intl.Locale(canonico);
      const format = locale.region ? `${locale.language}-${locale.region}` : "";
      if (ehFormatoRegional(format)) return format;
    } catch {
      // Ignora parâmetros malformados do navegador e segue para a próxima faixa.
    }
  }
}

export function resolverIdioma(entrada: Entrada): {
  idioma: Idioma;
  formatoRegional: FormatoRegional;
} {
  const doNavegador = faixas(entrada.acceptLanguage)
    .map(idiomaDaTag)
    .find((x): x is IdiomaDetectado => !!x);
  const idioma = ehIdioma(entrada.preferencia?.idioma)
    ? entrada.preferencia.idioma
    : ehIdioma(entrada.cookie)
      ? entrada.cookie
      : doNavegador?.idioma ?? (ehIdioma(entrada.padraoEmpresa) ? entrada.padraoEmpresa : "en");
  const formatoRegional = ehFormatoRegional(entrada.preferencia?.formatoRegional)
    ? entrada.preferencia.formatoRegional
    : regiaoDoNavegador(entrada.acceptLanguage) ?? (idioma === "pt-BR" ? "pt-BR" : "en-US");
  return { idioma, formatoRegional };
}

export function detectarIdiomaNavegador(header?: string | null): Idioma | undefined {
  return faixas(header).map(idiomaDaTag).find((x): x is IdiomaDetectado => !!x)?.idioma;
}
