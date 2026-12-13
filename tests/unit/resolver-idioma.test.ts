import { describe, expect, it } from "vitest";
import { resolverIdioma } from "@/lib/i18n/resolver-idioma";

describe("resolverIdioma", () => {
  it("prioriza preferência, cookie, navegador, empresa e inglês", () => {
    expect(resolverIdioma({ preferencia: { idioma: "en" }, cookie: "pt-BR", acceptLanguage: "pt-BR", padraoEmpresa: "pt-BR" }).idioma).toBe("en");
    expect(resolverIdioma({ cookie: "pt-BR", acceptLanguage: "en-US", padraoEmpresa: "en" }).idioma).toBe("pt-BR");
    expect(resolverIdioma({ acceptLanguage: "en-US,en;q=0.9", padraoEmpresa: "pt-BR" }).idioma).toBe("en");
    expect(resolverIdioma({ acceptLanguage: "fr-FR", padraoEmpresa: "pt-BR" }).idioma).toBe("pt-BR");
    expect(resolverIdioma({ acceptLanguage: "fr-FR" }).idioma).toBe("en");
  });

  it("mapeia qualquer português para pt-BR e inglês para en", () => {
    expect(resolverIdioma({ acceptLanguage: "pt-PT, en;q=0.5" })).toEqual({ idioma: "pt-BR", formatoRegional: "pt-BR" });
    expect(resolverIdioma({ acceptLanguage: "en-AU" })).toEqual({ idioma: "en", formatoRegional: "en-US" });
  });

  it("resolve formato regional pela preferência e depois pela região do navegador", () => {
    expect(resolverIdioma({ preferencia: { idioma: "pt-BR", formatoRegional: "de-DE" }, acceptLanguage: "en-GB" })).toEqual({ idioma: "pt-BR", formatoRegional: "de-DE" });
    expect(resolverIdioma({ acceptLanguage: "en-GB,en;q=0.8" }).formatoRegional).toBe("en-GB");
    expect(resolverIdioma({ acceptLanguage: "es-MX" })).toEqual({ idioma: "en", formatoRegional: "es-MX" });
  });

  it("ignora preferência e faixas inválidas", () => {
    expect(resolverIdioma({ preferencia: { idioma: "fr", formatoRegional: "xx-XX" }, cookie: "de", acceptLanguage: "%%%", padraoEmpresa: "pt-BR" })).toEqual({ idioma: "pt-BR", formatoRegional: "pt-BR" });
  });
});
