import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { codigosErro } from "@/lib/codigos-erro";

const base = join(process.cwd(), "messages");
const locales = ["pt-BR", "en"];
function arquivos(locale: string) {
  return readdirSync(join(base, locale)).filter((nome) => nome.endsWith(".json")).sort();
}
function chaves(valor: unknown, prefixo = ""): string[] {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) return [prefixo];
  return Object.entries(valor).flatMap(([chave, filho]) => chaves(filho, prefixo ? `${prefixo}.${chave}` : chave));
}
function valores(valor: unknown): string[] {
  if (typeof valor === "string") return [valor];
  if (Array.isArray(valor)) return valor.flatMap(valores);
  if (typeof valor === "object" && valor !== null) return Object.values(valor).flatMap(valores);
  return [];
}
function variaveisICU(texto: string) {
  return [...texto.matchAll(/\{([\w.-]+)(?:,[^{}]*)?\}/g)].map((m) => m[1]).sort();
}

describe("catálogos de idioma", () => {
  it("mantém os mesmos temas e chaves sem valores vazios", () => {
    expect(arquivos("pt-BR")).toEqual(arquivos("en"));
    for (const tema of arquivos("pt-BR")) {
      const pt = JSON.parse(readFileSync(join(base, "pt-BR", tema), "utf8"));
      const en = JSON.parse(readFileSync(join(base, "en", tema), "utf8"));
      expect(chaves(pt), tema).toEqual(chaves(en));
      expect(valores(pt).every((v) => v.trim().length > 0), tema).toBe(true);
      expect(valores(en).every((v) => v.trim().length > 0), tema).toBe(true);
      const ptStrings = new Map<string, string>();
      function collect(value: unknown, key = "") {
        if (typeof value === "string") ptStrings.set(key, value);
        else if (typeof value === "object" && value) Object.entries(value).forEach(([k, v]) => collect(v, key ? `${key}.${k}` : k));
      }
      collect(pt);
      function check(value: unknown, key = "") {
        if (typeof value === "string") expect(variaveisICU(value), `${tema}:${key}`).toEqual(variaveisICU(ptStrings.get(key) ?? ""));
        else if (typeof value === "object" && value) Object.entries(value).forEach(([k, v]) => check(v, key ? `${key}.${k}` : k));
      }
      check(en);
    }
  });

  it("inclui no catálogo de erros todos os códigos estáveis registrados", () => {
    for (const code of Object.values(codigosErro)) {
      const path = code.split(".");
      for (const locale of locales) {
        let value: unknown = JSON.parse(readFileSync(join(base, locale, "erros.json"), "utf8"));
        for (const segment of path)
          value = typeof value === "object" && value !== null ? (value as Record<string, unknown>)[segment] : undefined;
        expect(typeof value, `${locale}:${code}`).toBe("string");
      }
    }
  });
});
