import { describe, expect, it } from "vitest";
import { anioMesPeru, fechaPeruDesdeIso, formatearFechaPeru, formatearHoraPeru } from "./fechaPeru";

describe("fechaPeru", () => {
  // Regresión del bug real: 22:00 hora Perú cae, en UTC, al día siguiente.
  // Antes del fix, toISOString().slice(0,10) daba la fecha de mañana.
  it("resuelve la fecha correcta para una emisión nocturna (22:00 Perú = 03:00 UTC del día siguiente)", () => {
    const instante = new Date(Date.UTC(2026, 7, 8, 3, 0, 0)); // 2026-08-08 03:00 UTC
    expect(formatearFechaPeru(instante)).toBe("2026-08-07");
    expect(formatearHoraPeru(instante)).toBe("22:00:00");
  });

  // Regresión del caso más peligroso: cruce de mes/año, no solo de día —
  // afecta el bucketing del límite 500/mes y del billing interno.
  it("resuelve el año/mes correcto en un cruce de fin de año (23:30 Perú del 31/12 = 04:30 UTC del 1/1)", () => {
    const instante = new Date(Date.UTC(2027, 0, 1, 4, 30, 0)); // 2027-01-01 04:30 UTC
    expect(formatearFechaPeru(instante)).toBe("2026-12-31");
    expect(anioMesPeru(instante)).toEqual({ anio: 2026, mes: 12 });
  });

  it("no cambia la fecha para horarios de la mañana/tarde, donde UTC y Perú caen el mismo día", () => {
    const instante = new Date(Date.UTC(2026, 7, 7, 15, 0, 0)); // 2026-08-07 15:00 UTC = 10:00 Perú
    expect(formatearFechaPeru(instante)).toBe("2026-08-07");
    expect(anioMesPeru(instante)).toEqual({ anio: 2026, mes: 8 });
  });

  it("rellena con ceros los componentes de un solo dígito", () => {
    const instante = new Date(Date.UTC(2026, 0, 5, 10, 5, 3)); // 2026-01-05 10:05:03 UTC = 05:05:03 Perú
    expect(formatearFechaPeru(instante)).toBe("2026-01-05");
    expect(formatearHoraPeru(instante)).toBe("05:05:03");
  });
});

describe("fechaPeruDesdeIso", () => {
  it("conserva el día elegido al volver a formatearlo en hora Perú", () => {
    expect(formatearFechaPeru(fechaPeruDesdeIso("2026-08-07"))).toBe("2026-08-07");
  });
});
