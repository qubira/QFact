import { describe, expect, it } from "vitest";
import { EstadoComprobante } from "@/generated/prisma/client";
import { estadoDesdeCdr, parsearCdr } from "./cdr";

function cdrXml(opts: { codigo: string; descripcion: string; notas?: string[] }): string {
  const notas = (opts.notas ?? []).map((n) => `<cbc:Note>${n}</cbc:Note>`).join("");
  return `<ar:ApplicationResponse>
    <cbc:ResponseCode>${opts.codigo}</cbc:ResponseCode>
    <cbc:Description>${opts.descripcion}</cbc:Description>
    ${notas}
  </ar:ApplicationResponse>`;
}

describe("parsearCdr", () => {
  it("extrae código, descripción y notas de un CDR aceptado sin observaciones", () => {
    const resultado = parsearCdr(cdrXml({ codigo: "0", descripcion: "La Factura numero F001-1 ha sido aceptada" }));
    expect(resultado.codigoRespuesta).toBe("0");
    expect(resultado.descripcion).toBe("La Factura numero F001-1 ha sido aceptada");
    expect(resultado.notas).toEqual([]);
  });

  it("extrae múltiples notas de un CDR observado", () => {
    const resultado = parsearCdr(
      cdrXml({
        codigo: "0",
        descripcion: "La Factura numero F001-2 ha sido aceptada",
        notas: ["4174 - El documento no cuenta con FormaPago", "2800 - Advertencia menor"],
      }),
    );
    expect(resultado.notas).toEqual(["4174 - El documento no cuenta con FormaPago", "2800 - Advertencia menor"]);
  });

  it("extrae código de rechazo distinto de 0", () => {
    const resultado = parsearCdr(cdrXml({ codigo: "2371", descripcion: "El documento fue rechazado" }));
    expect(resultado.codigoRespuesta).toBe("2371");
  });

  it("lanza un error si el XML no trae cbc:ResponseCode (no es un CDR)", () => {
    expect(() => parsearCdr("<algo>no es un cdr</algo>")).toThrow(/ResponseCode/);
  });
});

describe("estadoDesdeCdr", () => {
  it("clasifica como ACEPTADO cuando el código es 0 y no hay notas", () => {
    const cdr = parsearCdr(cdrXml({ codigo: "0", descripcion: "Aceptado" }));
    expect(estadoDesdeCdr(cdr)).toBe(EstadoComprobante.ACEPTADO);
  });

  it("clasifica como OBSERVADO cuando el código es 0 pero hay notas de advertencia", () => {
    const cdr = parsearCdr(cdrXml({ codigo: "0", descripcion: "Aceptado con observaciones", notas: ["4174 - Aviso"] }));
    expect(estadoDesdeCdr(cdr)).toBe(EstadoComprobante.OBSERVADO);
  });

  it("clasifica como RECHAZADO cuando el código no es 0, sin importar las notas", () => {
    const cdr = parsearCdr(cdrXml({ codigo: "2371", descripcion: "Rechazado" }));
    expect(estadoDesdeCdr(cdr)).toBe(EstadoComprobante.RECHAZADO);
  });
});
