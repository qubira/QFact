import { prisma } from "@/server/db/client";
import { EstadoComprobante, TipoComprobante } from "@/generated/prisma/client";

// Solo Factura/Boleta ACEPTADOS pueden ser referenciados por una Nota de
// Crédito/Débito — no tendría sentido afectar algo rechazado o aún sin
// respuesta de SUNAT.
export async function listarComprobantesReferenciables(emisorId: string) {
  return prisma.comprobante.findMany({
    where: {
      emisorId,
      estado: EstadoComprobante.ACEPTADO,
      tipoComprobante: { in: [TipoComprobante.FACTURA, TipoComprobante.BOLETA] },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      serie: true,
      correlativo: true,
      clienteRazonSocial: true,
      total: true,
      moneda: true,
    },
  });
}
