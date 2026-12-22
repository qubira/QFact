import { describe, expect, it } from "vitest";
import { leerLimite } from "./limite";

describe("leerLimite", () => {
  it.each([
    ["", 20],
    ["?limit=abc", 20],
    ["?limit=5", 5],
    ["?limit=2.7", 2],
    ["?limit=0", 1],
    ["?limit=9999", 100],
  ])("%s → %i", (query, esperado) => {
    expect(leerLimite(`http://x/api${query}`)).toBe(esperado);
  });
});
