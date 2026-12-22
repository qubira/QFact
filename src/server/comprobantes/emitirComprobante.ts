import { prisma } from "@/server/db/client";
import { EstadoComprobante } from "@/generated/prisma/client";
import { mensajeError } from "@/lib/mensajeError";
import { firmarComprobante } from "./firmarComprobante";
import { enviarComprobante } from "./enviarComprobante";

// Firma (si está en BORRADOR) y envía a SUNAT. Si algo falla, deja el motivo en
// la bitácora para que el detalle del comprobante pueda explicarlo, y relanza.
export async function emitirComprobante(comprobanteId: string) {
  try {
    const { estado } = await prisma.comprobante.findUniqueOrThrow({
      where: { id: comprobanteId },
      select: { estado: true },
    });
    if (estado === EstadoComprobante.BORRADOR) {
      await firmarComprobante(comprobanteId);
    }
    return await enviarComprobante(comprobanteId);
  } catch (error) {
    const actual = await prisma.comprobante.findUnique({ where: { id: comprobanteId }, select: { estado: true } });
    if (actual) {
      await prisma.comprobanteEvento.create({
        data: {
          comprobanteId,
          estadoAnterior: actual.estado,
          estadoNuevo: actual.estado,
          detalle: { origen: "error-emision", mensaje: mensajeError(error, "No se pudo completar la emisión.") },
        },
      });
    }
    throw error;
  }
}
