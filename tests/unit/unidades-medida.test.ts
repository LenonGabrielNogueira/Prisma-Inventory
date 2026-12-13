import { describe, expect, it } from "vitest";
import { casasUnidade, UNIDADES_MEDIDA } from "@/lib/i18n/unidades-medida";
describe("unidades de medida",()=>{it("mantém códigos estáveis e precisão configurada",()=>{expect(UNIDADES_MEDIDA).toContain("LB");expect(casasUnidade("UN")).toBe(0);expect(casasUnidade("PC")).toBe(0);expect(casasUnidade("KG")).toBe(3);expect(casasUnidade("legado")).toBe(3);});});
