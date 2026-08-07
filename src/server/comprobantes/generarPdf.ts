import { prisma } from "@/server/db/client";
import { obtenerComprobanteParaXml } from "./obtenerParaXml";
import { generarPdfComprobante } from "@/server/pdf/generarPdf";

// Puente Prisma -> módulo PDF, mismo criterio que obtenerParaXml.ts.
// Requiere que el comprobante ya esté firmado (el QR necesita el hashDigest).
export async function generarPdfDeComprobante(comprobanteId: string): Promise<Buffer> {
  const comprobante = await prisma.comprobante.findUniqueOrThrow({ where: { id: comprobanteId } });

  if (!comprobante.hashDigest) {
    throw new Error(`El comprobante ${comprobanteId} todavía no está firmado (no tiene hashDigest)`);
  }

  const datos = await obtenerComprobanteParaXml(comprobanteId);
  return generarPdfComprobante(datos, comprobante.hashDigest);
}
