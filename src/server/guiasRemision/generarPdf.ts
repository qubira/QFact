import { prisma } from "@/server/db/client";
import { obtenerGuiaRemisionParaXml } from "./obtenerParaXml";
import { generarPdfGuiaRemision } from "@/server/pdf/generarPdfGuiaRemision";

// Puente Prisma -> módulo PDF, mismo criterio que server/comprobantes/generarPdf.ts.
export async function generarPdfDeGuiaRemision(guiaRemisionId: string): Promise<Buffer> {
  const guia = await prisma.guiaRemision.findUniqueOrThrow({ where: { id: guiaRemisionId } });

  if (!guia.hashDigest) {
    throw new Error(`La guía ${guiaRemisionId} todavía no está firmada (no tiene hashDigest)`);
  }

  const datos = await obtenerGuiaRemisionParaXml(guiaRemisionId);
  return generarPdfGuiaRemision(datos, guia.hashDigest);
}
