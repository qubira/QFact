import { describe, expect, it } from "vitest";
import { cifrarSecreto, descifrarSecreto, descifrarSecretoUtf8 } from "./crypto";

describe("cifrarSecreto / descifrarSecreto", () => {
  it("hace round-trip de un secreto de texto", () => {
    const { ciphertext, keyVersion } = cifrarSecreto("clave-sol-super-secreta");
    expect(descifrarSecretoUtf8(ciphertext, keyVersion)).toBe("clave-sol-super-secreta");
  });

  it("hace round-trip de datos binarios (ej. un .pfx)", () => {
    const binario = new Uint8Array([0, 1, 2, 255, 254, 10, 13, 128]);
    const { ciphertext, keyVersion } = cifrarSecreto(binario);
    const recuperado = descifrarSecreto(ciphertext, keyVersion);
    expect(new Uint8Array(recuperado)).toEqual(binario);
  });

  it("produce un ciphertext distinto en cada llamada (IV aleatorio) aunque el plaintext sea igual", () => {
    const a = cifrarSecreto("mismo-secreto");
    const b = cifrarSecreto("mismo-secreto");
    expect(Buffer.from(a.ciphertext).equals(Buffer.from(b.ciphertext))).toBe(false);
  });

  it("falla al descifrar si el ciphertext fue manipulado (protección de integridad GCM)", () => {
    const { ciphertext, keyVersion } = cifrarSecreto("dato-intacto");
    const manipulado = Buffer.from(ciphertext);
    manipulado[manipulado.length - 1] ^= 0xff; // altera el último byte de datos cifrados

    expect(() => descifrarSecreto(manipulado, keyVersion)).toThrow();
  });

  it("falla al descifrar con una keyVersion que no existe", () => {
    const { ciphertext } = cifrarSecreto("dato");
    expect(() => descifrarSecreto(ciphertext, 999)).toThrow(/Master Key/);
  });

  it("etiqueta el ciphertext con la keyVersion activa configurada", () => {
    const { keyVersion } = cifrarSecreto("dato");
    expect(keyVersion).toBe(1);
  });
});
