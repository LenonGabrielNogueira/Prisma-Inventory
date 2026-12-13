export const UNIDADES_MEDIDA = ["UN","CX","PAR","DZ","PC","KG","G","LB","OZ","L","ML","GAL","M","CM","FT","IN"] as const;
export type UnidadeMedida = (typeof UNIDADES_MEDIDA)[number];
export function casasUnidade(unidade: string) { return (["UN","CX","PAR","DZ","PC"] as string[]).includes(unidade) ? 0 : 3; }
export function ehUnidadeCatalogada(unidade: string): unidade is UnidadeMedida { return (UNIDADES_MEDIDA as readonly string[]).includes(unidade); }
