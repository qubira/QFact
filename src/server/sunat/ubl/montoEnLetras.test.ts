import { describe, expect, it } from "vitest";
import { montoEnLetras } from "./montoEnLetras";

describe("montoEnLetras", () => {
  it("convierte cero", () => {
    expect(montoEnLetras(0, "PEN")).toBe("CERO CON 00/100 SOLES");
  });

  it("convierte unidades simples", () => {
    expect(montoEnLetras(1, "PEN")).toBe("UNO CON 00/100 SOLES");
    expect(montoEnLetras(9, "PEN")).toBe("NUEVE CON 00/100 SOLES");
  });

  it("convierte los casos especiales del 10 al 29", () => {
    expect(montoEnLetras(10, "PEN")).toBe("DIEZ CON 00/100 SOLES");
    expect(montoEnLetras(16, "PEN")).toBe("DIECISEIS CON 00/100 SOLES");
    expect(montoEnLetras(21, "PEN")).toBe("VEINTIUNO CON 00/100 SOLES");
    expect(montoEnLetras(29, "PEN")).toBe("VEINTINUEVE CON 00/100 SOLES");
  });

  it("convierte decenas de 30 en adelante con 'Y'", () => {
    expect(montoEnLetras(30, "PEN")).toBe("TREINTA CON 00/100 SOLES");
    expect(montoEnLetras(45, "PEN")).toBe("CUARENTA Y CINCO CON 00/100 SOLES");
    expect(montoEnLetras(99, "PEN")).toBe("NOVENTA Y NUEVE CON 00/100 SOLES");
  });

  it("distingue CIEN (exacto) de CIENTO (con resto)", () => {
    expect(montoEnLetras(100, "PEN")).toBe("CIEN CON 00/100 SOLES");
    expect(montoEnLetras(101, "PEN")).toBe("CIENTO UNO CON 00/100 SOLES");
    expect(montoEnLetras(130, "PEN")).toBe("CIENTO TREINTA CON 00/100 SOLES");
  });

  it("convierte centenas completas", () => {
    expect(montoEnLetras(500, "PEN")).toBe("QUINIENTOS CON 00/100 SOLES");
    expect(montoEnLetras(999, "PEN")).toBe("NOVECIENTOS NOVENTA Y NUEVE CON 00/100 SOLES");
  });

  it("convierte miles, con 'MIL' singular sin 'UN' delante", () => {
    expect(montoEnLetras(1000, "PEN")).toBe("MIL CON 00/100 SOLES");
    expect(montoEnLetras(1001, "PEN")).toBe("MIL UNO CON 00/100 SOLES");
    expect(montoEnLetras(2000, "PEN")).toBe("DOS MIL CON 00/100 SOLES");
    expect(montoEnLetras(21345, "PEN")).toBe("VEINTIUNO MIL TRESCIENTOS CUARENTA Y CINCO CON 00/100 SOLES");
  });

  it("convierte millones, con 'UN MILLON' singular", () => {
    expect(montoEnLetras(1_000_000, "PEN")).toBe("UN MILLON CON 00/100 SOLES");
    expect(montoEnLetras(2_000_000, "PEN")).toBe("DOS MILLONES CON 00/100 SOLES");
    expect(montoEnLetras(1_500_250, "PEN")).toBe("UN MILLON QUINIENTOS MIL DOSCIENTOS CINCUENTA CON 00/100 SOLES");
  });

  it("calcula los centavos a partir de la parte decimal", () => {
    expect(montoEnLetras(236.5, "PEN")).toBe("DOSCIENTOS TREINTA Y SEIS CON 50/100 SOLES");
    expect(montoEnLetras(19.99, "PEN")).toBe("DIECINUEVE CON 99/100 SOLES");
    expect(montoEnLetras(0.05, "PEN")).toBe("CERO CON 05/100 SOLES");
  });

  it("usa el nombre de moneda correcto según el código ISO", () => {
    expect(montoEnLetras(10, "USD")).toBe("DIEZ CON 00/100 DOLARES AMERICANOS");
    expect(montoEnLetras(10, "EUR")).toBe("DIEZ CON 00/100 EUROS");
  });

  it("cae de vuelta al código ISO si la moneda no está en el catálogo", () => {
    expect(montoEnLetras(10, "GBP")).toBe("DIEZ CON 00/100 GBP");
  });
});
