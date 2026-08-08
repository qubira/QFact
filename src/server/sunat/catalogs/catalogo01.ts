// Catálogo 01 SUNAT — Tipo de Documento (subconjunto que soporta QubiraFact).
import { TipoComprobante } from "@/generated/prisma/client";

export const CODIGO_TIPO_DOCUMENTO: Record<TipoComprobante, string> = {
  [TipoComprobante.FACTURA]: "01",
  [TipoComprobante.BOLETA]: "03",
  [TipoComprobante.NOTA_CREDITO]: "07",
  [TipoComprobante.NOTA_DEBITO]: "08",
  [TipoComprobante.GUIA_REMISION_REMITENTE]: "09",
};
