import { prisma } from "@/server/db/client";
import { EstadoComprobante } from "@/generated/prisma/client";
import { mensajeError } from "@/lib/mensajeError";
import { firmarGuiaRemision } from "./firmarGuiaRemision";
import { enviarGuiaRemision } from "./enviarGuiaRemision";

// Mismo criterio que server/comprobantes/emitirComprobante.ts.
export async function emitirGuiaRemision(guiaRemisionId: string) {
  try {
    const { estado } = await prisma.guiaRemision.findUniqueOrThrow({
      where: { id: guiaRemisionId },
      select: { estado: true },
    });
    if (estado === EstadoComprobante.BORRADOR) {
      await firmarGuiaRemision(guiaRemisionId);
    }
    return await enviarGuiaRemision(guiaRemisionId);
  } catch (error) {
    const actual = await prisma.guiaRemision.findUnique({ where: { id: guiaRemisionId }, select: { estado: true } });
    if (actual) {
      await prisma.guiaRemisionEvento.create({
        data: {
          guiaRemisionId,
          estadoAnterior: actual.estado,
          estadoNuevo: actual.estado,
          detalle: { origen: "error-emision", mensaje: mensajeError(error, "No se pudo completar la emisión.") },
        },
      });
    }
    throw error;
  }
}
