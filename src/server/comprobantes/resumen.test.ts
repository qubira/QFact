import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/db/client", () => ({ prisma: {} }));

import { agruparVentasPorMes, ultimosMeses } from "./resumen";

describe("ultimosMeses", () => {
  it("cruza el cambio de año", () => {
    expect(ultimosMeses({ anio: 2026, mes: 2 }, 4)).toEqual([
      { anio: 2025, mes: 11 },
      { anio: 2025, mes: 12 },
      { anio: 2026, mes: 1 },
      { anio: 2026, mes: 2 },
    ]);
  });
});

describe("agruparVentasPorMes", () => {
  it("resta las notas de crédito y agrupa en hora Perú", () => {
    const meses = ultimosMeses({ anio: 2026, mes: 8 }, 2);
    const [julio, agosto] = agruparVentasPorMes(
      [
        // 31 de julio 20:00 en Lima, aunque en UTC ya sea agosto
        { fechaEmision: new Date("2026-08-01T01:00:00Z"), tipoComprobante: "FACTURA", total: 118, igv: 18 },
        { fechaEmision: new Date("2026-08-10T15:00:00Z"), tipoComprobante: "BOLETA", total: 59, igv: 9 },
        { fechaEmision: new Date("2026-08-11T15:00:00Z"), tipoComprobante: "NOTA_CREDITO", total: 59, igv: 9 },
      ],
      meses,
    );
    expect(julio).toMatchObject({ mes: 7, total: 118, igv: 18, cantidad: 1 });
    expect(agosto).toMatchObject({ mes: 8, total: 0, igv: 0, cantidad: 2 });
  });
});
