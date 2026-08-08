import { describe, expect, it } from "vitest";
import { esTransportePublico, MODALIDAD_TRASLADO } from "./catalogo18";

describe("esTransportePublico", () => {
  it("identifica el código 01 como transporte público", () => {
    expect(esTransportePublico(MODALIDAD_TRASLADO.TRANSPORTE_PUBLICO)).toBe(true);
  });

  it("identifica el código 02 como transporte privado (no público)", () => {
    expect(esTransportePublico(MODALIDAD_TRASLADO.TRANSPORTE_PRIVADO)).toBe(false);
  });

  it("cualquier otro código se considera no público", () => {
    expect(esTransportePublico("99")).toBe(false);
  });
});
