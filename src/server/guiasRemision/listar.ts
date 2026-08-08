import { prisma } from "@/server/db/client";
import { EstadoComprobante } from "@/generated/prisma/client";

export async function listarGuiasRemision(emisorId: string) {
  return prisma.guiaRemision.findMany({
    where: { emisorId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

// Mismo criterio que listarComprobantesProblematicosGlobal en
// server/comprobantes/listar.ts, pero para guías — modelo separado, así que
// necesita su propia consulta (ver server/comprobantes/listar.ts para el
// porqué del umbral de 60 minutos).
const MINUTOS_ATASCADO = 60;

export async function listarGuiasRemisionProblematicasGlobal() {
  const limiteAtascado = new Date(Date.now() - MINUTOS_ATASCADO * 60 * 1000);

  return prisma.guiaRemision.findMany({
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
