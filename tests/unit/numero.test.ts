import { describe, expect, it } from "vitest";
import { lerNumeroEstrito } from "@/lib/i18n/numero";
describe("leitura estrita regional",()=>{it("normaliza separador decimal conforme o locale",()=>{expect(lerNumeroEstrito("1,5","pt-BR")).toBe("1.5");expect(lerNumeroEstrito("1.5","en-US")).toBe("1.5");});it("recusa separador agrupador sem agrupamento válido e lixo",()=>{expect(lerNumeroEstrito("1.500,5","en-US")).toBeNull();expect(lerNumeroEstrito("1,5x","pt-BR")).toBeNull();expect(lerNumeroEstrito("1,234.5","en-US")).toBe("1234.5");});});
