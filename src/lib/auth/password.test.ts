import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("hashPassword / verifyPassword", () => {
  it("verifica correctamente la contraseña correcta", () => {
    const stored = hashPassword("MiClaveSegura123!");
    expect(verifyPassword("MiClaveSegura123!", stored)).toBe(true);
  });

  it("rechaza una contraseña incorrecta", () => {
    const stored = hashPassword("MiClaveSegura123!");
    expect(verifyPassword("OtraClave", stored)).toBe(false);
  });

  it("nunca guarda la contraseña en texto plano", () => {
    const stored = hashPassword("MiClaveSegura123!");
    expect(stored).not.toContain("MiClaveSegura123!");
  });

  it("genera un salt distinto (y por lo tanto un hash distinto) en cada llamada", () => {
    const a = hashPassword("MismaClave");
    const b = hashPassword("MismaClave");
    expect(a).not.toBe(b);
    expect(verifyPassword("MismaClave", a)).toBe(true);
    expect(verifyPassword("MismaClave", b)).toBe(true);
  });

  it("rechaza un valor almacenado con formato inválido en vez de lanzar una excepción", () => {
    expect(verifyPassword("cualquier-cosa", "hash-sin-salt-formato-invalido")).toBe(false);
    expect(verifyPassword("cualquier-cosa", "")).toBe(false);
  });
});
