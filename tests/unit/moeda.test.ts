import { describe, expect, it } from "vitest";
import { formatarMoeda } from "@/lib/i18n/moeda";
describe("moeda",()=>{it("formata pelo locale e moeda informados",()=>{expect(formatarMoeda(1234.5,"BRL","pt-BR")).toContain("R$");expect(formatarMoeda(1234.5,"USD","en-US")).toContain("$");});});
