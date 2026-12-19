import { prisma } from "@/server/db/client";
import { EstadoComprobante, TipoComprobante } from "@/generated/prisma/client";

// Solo Factura/Boleta ACEPTADOS pueden ser referenciados por una Nota de
// Crédito/Débito — no tendría sentido afectar algo rechazado o aún sin
// respuesta de SUNAT.
const MINUTOS_ATASCADO = 60;

// Para el panel de plataforma: comprobantes que necesitan atención humana en
// cualquier tenant — rechazados, observados por SUNAT, o atascados en un
// estado intermedio (ENVIADO/FIRMADO) más tiempo del que debería tomar un
// envío normal, señal de que el proceso se cortó a mitad de camino.
export async function listarComprobantesProblematicosGlobal() {
  const limiteAtascado = new Date(Date.now() - MINUTOS_ATASCADO * 60 * 1000);

  return prisma.comprobante.findMany({
    where: {
      OR: [
        { estado: { in: [EstadoComprobante.RECHAZADO, EstadoComprobante.OBSERVADO] } },
        {
          estado: { in: [EstadoComprobante.ENVIADO, EstadoComprobante.FIRMADO] },
          updatedAt: { lt: limiteAtascado },
        },
      ],
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { emisor: { include: { tenant: true } } },
  });
}

export async function listarComprobantesReferenciables(emisorId: string) {
  return prisma.comprobante.findMany({
    where: {
      emisorId,
      estado: { in: [EstadoComprobante.ACEPTADO, EstadoComprobante.OBSERVADO] },
      tipoComprobante: { in: [TipoComprobante.FACTURA, TipoComprobante.BOLETA] },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      serie: true,
      correlativo: true,
      clienteTipoDoc: true,
      clienteNumDoc: true,
      clienteRazonSocial: true,
      total: true,
      moneda: true,
    },
  });
}
