import { describe, expect, it } from "vitest";
import { requiereDatosAduaneros, MOTIVO_TRASLADO } from "./catalogo20";

describe("requiereDatosAduaneros", () => {
  it("exige datos aduaneros para importación", () => {
    expect(requiereDatosAduaneros(MOTIVO_TRASLADO.IMPORTACION)).toBe(true);
  });

  it("exige datos aduaneros para exportación", () => {
    expect(requiereDatosAduaneros(MOTIVO_TRASLADO.EXPORTACION)).toBe(true);
  });

  it("no exige datos aduaneros para venta", () => {
    expect(requiereDatosAduaneros(MOTIVO_TRASLADO.VENTA)).toBe(false);
  });
});
