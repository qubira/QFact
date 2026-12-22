import { describe, expect, it } from "vitest";
import { calcularTotales, IGV_RATE, type ItemInput } from "./calculos";

function item(overrides: Partial<ItemInput>): ItemInput {
  return {
    numeroItem: 1,
    descripcion: "Item de prueba",
    unidadMedida: "NIU",
    cantidad: 1,
    valorUnitario: 100,
    tipoAfectacionIgv: "10", // Gravado - Operación Onerosa
    ...overrides,
  };
}

describe("calcularTotales", () => {
  it("calcula IGV al 18% sobre un ítem gravado", () => {
    const resultado = calcularTotales([item({ cantidad: 2, valorUnitario: 100 })]);

    expect(resultado.subtotal.toString()).toBe("200");
    expect(resultado.igv.toString()).toBe("36");
    expect(resultado.total.toString()).toBe("236");

    const [calculado] = resultado.items;
    expect(calculado.igv.toString()).toBe("36");
    expect(calculado.totalItem.toString()).toBe("236");
    // precioUnitario = valorUnitario * 1.18, con 3 decimales
    expect(calculado.precioUnitario.toString()).toBe("118");
  });

  it("no calcula IGV para un ítem exonerado", () => {
    const resultado = calcularTotales([item({ tipoAfectacionIgv: "20", valorUnitario: 50 })]);

    expect(resultado.igv.toString()).toBe("0");
    expect(resultado.subtotal.toString()).toBe("50");
    expect(resultado.total.toString()).toBe("50");
    expect(resultado.items[0].precioUnitario.toString()).toBe("50");
  });

  it("agrega subtotal/igv/total de varios ítems mixtos (gravado + exonerado)", () => {
    const resultado = calcularTotales([
      item({ numeroItem: 1, tipoAfectacionIgv: "10", cantidad: 1, valorUnitario: 100 }),
      item({ numeroItem: 2, tipoAfectacionIgv: "20", cantidad: 1, valorUnitario: 50 }),
    ]);

    expect(resultado.subtotal.toString()).toBe("150");
    expect(resultado.igv.toString()).toBe("18");
    expect(resultado.total.toString()).toBe("168");
    expect(resultado.items).toHaveLength(2);
  });

  it("redondea el IGV por ítem a 2 decimales antes de sumar (evita arrastre de error)", () => {
    // 33.33 * 0.18 = 5.9994 -> redondeado a 6.00 por ítem
    const resultado = calcularTotales([
      item({ numeroItem: 1, cantidad: 1, valorUnitario: 33.33 }),
      item({ numeroItem: 2, cantidad: 1, valorUnitario: 33.33 }),
      item({ numeroItem: 3, cantidad: 1, valorUnitario: 33.33 }),
    ]);

    for (const it of resultado.items) {
      expect(it.igv.toDecimalPlaces(2).toString()).toBe(it.igv.toString());
    }
    expect(resultado.subtotal.toString()).toBe("99.99");
    expect(resultado.igv.toString()).toBe("18");
  });

  it("el subtotal es la suma de los importes de línea ya redondeados", () => {
    // 0.5 * 0.01 = 0.005 → 0.01 por línea; sin redondear antes, la suma daba 0.01 en vez de 0.02
    const resultado = calcularTotales([
      item({ numeroItem: 1, cantidad: 0.5, valorUnitario: 0.01, tipoAfectacionIgv: "20" }),
      item({ numeroItem: 2, cantidad: 0.5, valorUnitario: 0.01, tipoAfectacionIgv: "20" }),
    ]);
    const lineas = resultado.items.reduce((acc, i) => acc + Number(i.totalItem), 0);
    expect(Number(resultado.subtotal)).toBeCloseTo(lineas, 10);
  });

  it("usa la tasa oficial de IGV vigente (18%)", () => {
    expect(IGV_RATE.toString()).toBe("0.18");
  });

  it("devuelve totales en cero para una lista vacía de ítems", () => {
    const resultado = calcularTotales([]);
    expect(resultado.subtotal.toString()).toBe("0");
    expect(resultado.igv.toString()).toBe("0");
    expect(resultado.total.toString()).toBe("0");
    expect(resultado.items).toEqual([]);
  });

  it("desglosa correctamente gravadas, exoneradas, inafectas, exportación y gratuitas sin sumar gratuitas al total", () => {
    const resultado = calcularTotales([
      item({ numeroItem: 1, tipoAfectacionIgv: "10", cantidad: 1, valorUnitario: 100 }),
      item({ numeroItem: 2, tipoAfectacionIgv: "20", cantidad: 1, valorUnitario: 50 }),
      item({ numeroItem: 3, tipoAfectacionIgv: "30", cantidad: 1, valorUnitario: 40 }),
      item({ numeroItem: 4, tipoAfectacionIgv: "40", cantidad: 1, valorUnitario: 30 }),
      item({ numeroItem: 5, tipoAfectacionIgv: "21", cantidad: 1, valorUnitario: 25 }),
    ]);

    expect(resultado.opGravadas.toString()).toBe("100");
    expect(resultado.opExoneradas.toString()).toBe("50");
    expect(resultado.opInafectas.toString()).toBe("40");
    expect(resultado.opExportacion.toString()).toBe("30");
    expect(resultado.opGratuitas.toString()).toBe("25");
    expect(resultado.subtotal.toString()).toBe("220");
    expect(resultado.igv.toString()).toBe("18");
    expect(resultado.total.toString()).toBe("238");
  });
});
