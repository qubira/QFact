import { prisma } from "@/server/db/client";
import { EstadoComprobante, Prisma, TipoComprobante } from "@/generated/prisma/client";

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

// `incluirId`: el comprobante que el usuario eligió desde su detalle ("Anular
// con Nota de Crédito") va siempre en la lista, aunque sea más antiguo que los 50 últimos.
export async function listarComprobantesReferenciables(emisorId: string, incluirId?: string) {
  const [recientes, elegido] = await Promise.all([
    consultarReferenciables(emisorId),
    incluirId ? consultarReferenciables(emisorId, incluirId) : [],
  ]);
  return [...elegido.filter((c) => !recientes.some((r) => r.id === c.id)), ...recientes];
}

async function consultarReferenciables(emisorId: string, id?: string) {
  return prisma.comprobante.findMany({
    where: {
      emisorId,
      ...(id ? { id } : {}),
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

export const COMPROBANTES_POR_PAGINA = 25;

export interface FiltrosComprobantes {
  tipo?: TipoComprobante;
  // "PENDIENTES": todo lo que todavía no tiene respuesta de SUNAT.
  estado?: EstadoComprobante | "PENDIENTES";
  q?: string;
  pagina: number;
}

export async function buscarComprobantes(emisorId: string, { tipo, estado, q, pagina }: FiltrosComprobantes) {
  // "F001-12" busca ese número exacto; cualquier otro texto, en serie y cliente.
  const numero = /^([A-Z0-9]{4})\s*-\s*0*(\d{1,8})$/i.exec(q ?? "");
  const contiene = { contains: q, mode: "insensitive" as const };
  const where: Prisma.ComprobanteWhereInput = {
    emisorId,
    ...(tipo ? { tipoComprobante: tipo } : {}),
    ...(estado === "PENDIENTES"
      ? { estado: { in: [EstadoComprobante.BORRADOR, EstadoComprobante.FIRMADO, EstadoComprobante.ENVIADO] } }
      : estado
        ? { estado }
        : {}),
    ...(numero
      ? { serie: numero[1].toUpperCase(), correlativo: Number(numero[2]) }
      : q
        ? { OR: [{ serie: contiene }, { clienteRazonSocial: contiene }, { clienteNumDoc: contiene }] }
        : {}),
  };

  const [total, comprobantes] = await Promise.all([
    prisma.comprobante.count({ where }),
    prisma.comprobante.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (pagina - 1) * COMPROBANTES_POR_PAGINA,
      take: COMPROBANTES_POR_PAGINA,
    }),
  ]);
  return { total, comprobantes, paginas: Math.max(1, Math.ceil(total / COMPROBANTES_POR_PAGINA)) };
}
