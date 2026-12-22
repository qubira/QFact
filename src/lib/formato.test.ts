import { describe, expect, it } from "vitest";
import { fecha, fechaHora, monto } from "./formato";

describe("formato", () => {
  it("muestra montos con símbolo, miles y dos decimales", () => {
    expect(monto(1234.5)).toBe("S/ 1,234.50");
    expect(monto("-20", "USD")).toBe("−US$ 20.00");
  });

  it("muestra fechas en hora Perú", () => {
    const noche = new Date("2026-08-08T03:05:00Z"); // 22:05 del 7 en Lima
    expect(fecha(noche)).toBe("07/08/2026");
    expect(fechaHora(noche)).toBe("07/08/2026 22:05");
  });
});
