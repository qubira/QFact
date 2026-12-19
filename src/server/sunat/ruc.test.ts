import { describe, expect, it } from "vitest";
import {
  esRuc10,
  esRuc20,
  extraerDniDeRuc10,
  tipoContribuyenteDesdeRuc,
  validarDigitoVerificadorRuc,
} from "./ruc";

describe("ruc.ts — validación de RUC peruano y RUC 10", () => {
  it("identifica correctamente RUC 10 (Persona Natural con Negocio) y extrae el DNI", () => {
    expect(esRuc10("10764275981")).toBe(true);
    expect(esRuc20("10764275981")).toBe(false);
    expect(tipoContribuyenteDesdeRuc("10764275981")).toBe("RUC_10");
    expect(extraerDniDeRuc10("10764275981")).toBe("76427598");
  });

  it("identifica correctamente RUC 20 (Persona Jurídica) y no extrae DNI", () => {
    expect(esRuc20("20100047218")).toBe(true);
    expect(esRuc10("20100047218")).toBe(false);
    expect(tipoContribuyenteDesdeRuc("20100047218")).toBe("RUC_20");
    expect(extraerDniDeRuc10("20100047218")).toBeNull();
  });

  it("valida el dígito verificador SUNAT (módulo 11) para RUCs reales", () => {
    expect(validarDigitoVerificadorRuc("10764275981")).toBe(true);
    expect(validarDigitoVerificadorRuc("20100047218")).toBe(true); // BCP
    expect(validarDigitoVerificadorRuc("10764275982")).toBe(false);
    expect(validarDigitoVerificadorRuc("99123456789")).toBe(false);
    expect(validarDigitoVerificadorRuc("12345")).toBe(false);
  });
});
