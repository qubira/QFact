import { describe, expect, it } from "vitest";
import { evaluarVencimientoCertificado } from "./certificadoVencimiento";

const AHORA = new Date("2026-08-07T15:00:00Z");
const DIA_MS = 24 * 60 * 60 * 1000;

describe("evaluarVencimientoCertificado", () => {
  it("clasifica como vencido un certificado con fecha pasada", () => {
    const resultado = evaluarVencimientoCertificado(new Date(AHORA.getTime() - DIA_MS), AHORA);
    expect(resultado.estado).toBe("vencido");
    expect(resultado.diasParaVencer).toBeLessThan(0);
  });

  it("clasifica como por_vencer dentro de los 30 días", () => {
    const resultado = evaluarVencimientoCertificado(new Date(AHORA.getTime() + 10 * DIA_MS), AHORA);
    expect(resultado.estado).toBe("por_vencer");
    expect(resultado.diasParaVencer).toBe(10);
  });

  it("el límite de 30 días todavía cuenta como por_vencer (borde inclusivo)", () => {
    const resultado = evaluarVencimientoCertificado(new Date(AHORA.getTime() + 30 * DIA_MS), AHORA);
    expect(resultado.estado).toBe("por_vencer");
  });

  it("31 días o más es vigente, no alerta todavía", () => {
    const resultado = evaluarVencimientoCertificado(new Date(AHORA.getTime() + 31 * DIA_MS), AHORA);
    expect(resultado.estado).toBe("vigente");
  });

  it("está vigente muy lejos en el futuro", () => {
    const resultado = evaluarVencimientoCertificado(new Date(AHORA.getTime() + 365 * DIA_MS), AHORA);
    expect(resultado.estado).toBe("vigente");
    expect(resultado.diasParaVencer).toBe(365);
  });
});
