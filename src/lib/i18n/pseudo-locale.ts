function transformar(valor: unknown): unknown {
  if (typeof valor === "string") {
    const acentuado = valor.replace(/[aeiouáéíóú]/gi, (letra) => {
      const pares: Record<string, string> = {
        a: "á", e: "é", i: "í", o: "ó", u: "ú",
        A: "Á", E: "É", I: "Í", O: "Ó", U: "Ú",
        á: "á", é: "é", í: "í", ó: "ó", ú: "ú",
        Á: "Á", É: "É", Í: "Í", Ó: "Ó", Ú: "Ú",
      };
      return pares[letra] ?? letra;
    });
    return `［${acentuado}］`;
  }
  if (Array.isArray(valor)) return valor.map(transformar);
  if (typeof valor === "object" && valor !== null)
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, transformar(v)]));
  return valor;
}

export function pseudoLocalizar<T>(catalogo: T): T {
  return transformar(catalogo) as T;
}
