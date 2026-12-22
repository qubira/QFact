import { describe, expect, it } from "vitest";
import { leerPeriodo } from "./periodo";

const hoy = { anio: 2026, mes: 8 };

describe("leerPeriodo", () => {
  it("acepta un periodo válido", () => {
    expect(leerPeriodo({ anio: "2025", mes: "12" }, hoy)).toEqual({ anio: 2025, mes: 12 });
  });

  it.each([{}, { anio: "abc", mes: "13" }, { anio: "0", mes: "0" }, { anio: "1e9", mes: "-1" }])(
    "usa el mes actual si no es válido: %o",
    (params) => {
      expect(leerPeriodo(params, hoy)).toEqual(hoy);
    },
  );
});
