import { webcrypto } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { gerarUuid } from "@/lib/uuid";

afterEach(() => vi.unstubAllGlobals());

it.each([
  ["com randomUUID", webcrypto],
  [
    "sem randomUUID, como em HTTP",
    { getRandomValues: webcrypto.getRandomValues.bind(webcrypto) },
  ],
] as const)("gera UUIDs v4 únicos %s", (_modo, crypto) => {
  vi.stubGlobal("crypto", crypto);
  const ids = Array.from({ length: 200 }, () => gerarUuid());
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) {
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  }
});
