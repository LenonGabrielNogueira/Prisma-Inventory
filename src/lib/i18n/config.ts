export const idiomas = ["pt-BR", "en"] as const;
export type Idioma = (typeof idiomas)[number];

export const formatosRegionais = [
  "pt-BR", "en-US", "en-GB", "es-ES", "es-MX", "de-DE", "fr-FR", "it-IT",
] as const;
export type FormatoRegional = (typeof formatosRegionais)[number];

export function ehIdioma(valor: unknown): valor is Idioma {
  return typeof valor === "string" && idiomas.includes(valor as Idioma);
}
export function ehFormatoRegional(valor: unknown): valor is FormatoRegional {
  return typeof valor === "string" && formatosRegionais.includes(valor as FormatoRegional);
}
