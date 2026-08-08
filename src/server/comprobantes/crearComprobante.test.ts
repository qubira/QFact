import { describe, expect, it } from "vitest";
import { crearComprobanteSchema } from "./crearComprobante";

const base = {
  emisorId: "emisor-1",
  tipoComprobante: "FACTURA",
  serie: "F001",
  fechaEmision: new Date("2026-08-07T15:00:00Z"),
  cliente: { tipoDoc: "6", numDoc: "20123456789", razonSocial: "Cliente de Prueba S.A.C." },
  items: [{ descripcion: "Servicio", unidadMedida: "NIU", cantidad: 1, valorUnitario: 100, tipoAfectacionIgv: "10" }],
};

describe("crearComprobanteSchema", () => {
  it("acepta los 4 tipos de comprobante de pago", () => {
    for (const tipoComprobante of ["FACTURA", "BOLETA", "NOTA_CREDITO", "NOTA_DEBITO"]) {
      const data =
        tipoComprobante === "NOTA_CREDITO" || tipoComprobante === "NOTA_DEBITO"
          ? { ...base, tipoComprobante, documentoReferenciaId: "doc-1", motivoNota: "01" }
          : { ...base, tipoComprobante };
      expect(crearComprobanteSchema.safeParse(data).success).toBe(true);
    }
  });

  // Regresión de un bug real encontrado al agregar Guía de Remisión: antes
  // de este fix, tipoComprobante usaba z.nativeEnum(TipoComprobante) — que
  // ahora incluye GUIA_REMISION_REMITENTE — así que este módulo (pensado
  // solo para comprobantes de pago con monto y cliente) aceptaba crear un
  // "Comprobante" de tipo Guía, consumiendo un correlativo antes de fallar
  // recién al armar el XML.
  it("rechaza GUIA_REMISION_REMITENTE — ese tipo no tiene monto ni cliente, lo crea otro módulo", () => {
    const resultado = crearComprobanteSchema.safeParse({ ...base, tipoComprobante: "GUIA_REMISION_REMITENTE" });
    expect(resultado.success).toBe(false);
  });
});
