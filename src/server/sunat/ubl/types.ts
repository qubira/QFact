import { z } from "zod";
import { RegimenTributario, TipoComprobante } from "@/generated/prisma/client";

// Input del módulo UBL: no depende de Prisma directamente (lo arma
// server/comprobantes/obtenerParaXml.ts a partir del Comprobante ya
// persistido), así este módulo se puede probar y reutilizar aislado.

const emisorSchema = z.object({
  ruc: z.string().length(11),
  razonSocial: z.string().min(1),
  nombreComercial: z.string().optional(),
  ubigeo: z.string().min(1),
  direccion: z.string().min(1),
  regimenTributario: z.nativeEnum(RegimenTributario).optional(),
});

const clienteSchema = z.object({
  tipoDoc: z.string().min(1),
  numDoc: z.string().min(1),
  razonSocial: z.string().min(1),
});

const itemSchema = z.object({
  numeroItem: z.number().int().positive(),
  codigoProducto: z.string().optional(),
  descripcion: z.string().min(1),
  unidadMedida: z.string().min(1),
  cantidad: z.string(), // Decimal serializado como string, para no perder precisión
  valorUnitario: z.string(),
  // Importe de línea antes de IGV (cantidad * valorUnitario) — NO es lo mismo
  // que valorUnitario; se usa en LineExtensionAmount y TaxableAmount.
  valorVenta: z.string(),
  precioUnitario: z.string(),
  tipoAfectacionIgv: z.string().min(1),
  igv: z.string(),
  totalItem: z.string(),
});

const documentoReferenciaSchema = z.object({
  tipoComprobante: z.nativeEnum(TipoComprobante),
  serie: z.string().min(1),
  correlativo: z.number().int().positive(),
});

export const cuotaPagoSchema = z.object({
  monto: z.string(),
  fechaVencimiento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de vencimiento debe ser YYYY-MM-DD"),
});

export type CuotaPago = z.infer<typeof cuotaPagoSchema>;

// Solo comprobantes de pago (con monto y cliente) — GUIA_REMISION_REMITENTE
// tiene su propio DTO y su propio builder, ver server/sunat/ubl/guiaRemision.ts.
const TIPOS_COMPROBANTE_DE_PAGO = [
  TipoComprobante.FACTURA,
  TipoComprobante.BOLETA,
  TipoComprobante.NOTA_CREDITO,
  TipoComprobante.NOTA_DEBITO,
] as const;

export const comprobanteXmlSchema = z.object({
  tipoComprobante: z.enum(TIPOS_COMPROBANTE_DE_PAGO),
  serie: z.string().min(1),
  correlativo: z.number().int().positive(),
  fechaEmision: z.date(),
  moneda: z.string().length(3),
  emisor: emisorSchema,
  cliente: clienteSchema,
  items: z.array(itemSchema).min(1),
  subtotal: z.string(),
  igv: z.string(),
  total: z.string(),
  condicionPago: z.enum(["Contado", "Credito"]).optional(),
  cuotas: z.array(cuotaPagoSchema).optional(),
  // Solo para NOTA_CREDITO / NOTA_DEBITO
  documentoReferencia: documentoReferenciaSchema.optional(),
  motivoCodigo: z.string().optional(),
  motivoDescripcion: z.string().optional(),
});

export type ComprobanteXmlInput = z.infer<typeof comprobanteXmlSchema>;
