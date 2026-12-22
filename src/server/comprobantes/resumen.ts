import { EstadoComprobante, Prisma, TipoComprobante } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import { anioMesPeru, type AnioMes } from "@/lib/fechaPeru";

const EMITIDOS = [EstadoComprobante.ACEPTADO, EstadoComprobante.OBSERVADO];

export interface VentasMes extends AnioMes {
  total: number;
  igv: number;
  cantidad: number;
}

interface VentaParaResumen {
  fechaEmision: Date;
  tipoComprobante: TipoComprobante;
  total: Prisma.Decimal | number;
  igv: Prisma.Decimal | number;
}

// Los `cantidad` meses que terminan en el de `hasta`, del más antiguo al más reciente.
export function ultimosMeses(hasta: AnioMes, cantidad: number): AnioMes[] {
  return Array.from({ length: cantidad }, (_, i) => {
    const indice = hasta.anio * 12 + (hasta.mes - 1) - (cantidad - 1 - i);
    return { anio: Math.floor(indice / 12), mes: (indice % 12) + 1 };
  });
}

// Suma ventas por mes en hora Perú. Las Notas de Crédito restan.
export function agruparVentasPorMes(ventas: VentaParaResumen[], meses: AnioMes[]): VentasMes[] {
  const porMes = new Map(meses.map((m) => [`${m.anio}-${m.mes}`, { ...m, total: 0, igv: 0, cantidad: 0 }]));
  for (const venta of ventas) {
    const { anio, mes } = anioMesPeru(venta.fechaEmision);
    const acumulado = porMes.get(`${anio}-${mes}`);
    if (!acumulado) continue;
    const signo = venta.tipoComprobante === TipoComprobante.NOTA_CREDITO ? -1 : 1;
    acumulado.total += signo * Number(venta.total);
    acumulado.igv += signo * Number(venta.igv);
    acumulado.cantidad += 1;
  }
  return [...porMes.values()].map((m) => ({
    ...m,
    total: Math.round(m.total * 100) / 100,
    igv: Math.round(m.igv * 100) / 100,
  }));
}

// Todo lo que muestra el Inicio del panel. Solo suma soles: los comprobantes en
// dólares se cuentan aparte porque convertirlos exige el tipo de cambio del día.
export async function obtenerResumenInicio(emisorId: string) {
  const meses = ultimosMeses(anioMesPeru(new Date()), 6);
  const inicio = (m: AnioMes) => new Date(`${m.anio}-${String(m.mes).padStart(2, "0")}-01T00:00:00-05:00`);
  const inicioMes = inicio(meses[meses.length - 1]);

  const [ventas, enDolares, sinEnviar, rechazados, guiasPendientes, bajasPendientes, ultimos] = await Promise.all([
    prisma.comprobante.findMany({
      where: { emisorId, moneda: "PEN", estado: { in: EMITIDOS }, fechaEmision: { gte: inicio(meses[0]) } },
      select: { fechaEmision: true, tipoComprobante: true, total: true, igv: true },
    }),
    prisma.comprobante.count({
      where: { emisorId, moneda: "USD", estado: { in: EMITIDOS }, fechaEmision: { gte: inicioMes } },
    }),
    prisma.comprobante.count({
      where: {
        emisorId,
        estado: { in: [EstadoComprobante.BORRADOR, EstadoComprobante.FIRMADO, EstadoComprobante.ENVIADO] },
      },
    }),
    prisma.comprobante.count({
      where: { emisorId, estado: EstadoComprobante.RECHAZADO, fechaEmision: { gte: inicioMes } },
    }),
    prisma.guiaRemision.count({
      where: {
        emisorId,
        estado: { in: [EstadoComprobante.BORRADOR, EstadoComprobante.FIRMADO, EstadoComprobante.ENVIADO] },
      },
    }),
    prisma.comunicacionBaja.findMany({
      where: { emisorId, estado: EstadoComprobante.ENVIADO },
      select: { comprobanteId: true, identificador: true },
      take: 5,
    }),
    prisma.comprobante.findMany({
      where: { emisorId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        serie: true,
        correlativo: true,
        tipoComprobante: true,
        clienteRazonSocial: true,
        fechaEmision: true,
        moneda: true,
        total: true,
        estado: true,
      },
    }),
  ]);

  return {
    meses: agruparVentasPorMes(ventas, meses),
    enDolares,
    sinEnviar,
    rechazados,
    guiasPendientes,
    bajasPendientes,
    ultimos,
  };
}
