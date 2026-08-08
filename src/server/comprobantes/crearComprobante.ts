import { z } from "zod";
import { prisma } from "@/server/db/client";
import { EstadoComprobante, Prisma, TipoComprobante } from "@/generated/prisma/client";
import { SerieNoEncontradaError, DocumentoReferenciaInvalidoError, TenantSuspendidoError } from "@/server/errors";
import { registrarEmisionEnConteoMensual } from "@/server/billing/conteoMensual";
import { registrarUsoMensualTenant } from "@/server/billing/tenantUsoMensual";
import { calcularTotales } from "./calculos";

const itemSchema = z.object({
  codigoProducto: z.string().optional(),
  descripcion: z.string().min(1),
  unidadMedida: z.string().min(1),
  cantidad: z.number().positive(),
  valorUnitario: z.number().nonnegative(),
  tipoAfectacionIgv: z.string().min(1),
});

// Explícito en vez de z.nativeEnum(TipoComprobante): este módulo solo crea
// comprobantes de pago (con subtotal/igv/total/cliente). GUIA_REMISION_REMITENTE
// no tiene monto ni "cliente" — se crea por server/guiasRemision/crearGuiaRemision.ts,
// que es quien conoce su propio esquema. Sin este límite, TipoComprobante.nativeEnum
// aceptaría GUIA_REMISION_REMITENTE acá igual, reservando un correlativo para un
// registro que después fallaría al armar el XML (mismo tipo de bug que ya se
// corrigió una vez para Nota de Crédito/Débito sin referencia).
const TIPOS_COMPROBANTE_DE_PAGO = [
  TipoComprobante.FACTURA,
  TipoComprobante.BOLETA,
  TipoComprobante.NOTA_CREDITO,
  TipoComprobante.NOTA_DEBITO,
] as const;

export const crearComprobanteSchema = z
  .object({
    emisorId: z.string().min(1),
    tipoComprobante: z.enum(TIPOS_COMPROBANTE_DE_PAGO),
    serie: z.string().min(1),
    fechaEmision: z.date(),
    moneda: z.string().default("PEN"),
    cliente: z.object({
      tipoDoc: z.string().min(1),
      numDoc: z.string().min(1),
      razonSocial: z.string().min(1),
    }),
    items: z.array(itemSchema).min(1),
    // Notas de crédito/débito: comprobante que están afectando y motivo (catálogo 09/10).
    documentoReferenciaId: z.string().optional(),
    motivoNota: z.string().optional(),
  })
  // Bug real que esto previene: sin este refine, POST /api/v1/comprobantes
  // podía crear una Nota de Crédito/Débito sin referencia — el comprobante
  // se creaba igual (BORRADOR, correlativo ya consumido) y recién fallaba
  // más tarde al generar el XML (discrepancyResponseYReferencia exige estos
  // campos), dejando el comprobante atascado en BORRADOR para siempre: no
  // hay botón de "reintentar firmar" en ningún lado, solo "reintentar
  // enviar" para FIRMADO. Ahora se rechaza antes de reservar el correlativo.
  .refine(
    (data) => {
      const esNota = data.tipoComprobante === TipoComprobante.NOTA_CREDITO || data.tipoComprobante === TipoComprobante.NOTA_DEBITO;
      return !esNota || (!!data.documentoReferenciaId && !!data.motivoNota);
    },
    {
      message: "Nota de Crédito/Débito requiere documentoReferenciaId y motivoNota",
      path: ["documentoReferenciaId"],
    },
  )
  // Catálogo 06: RUC (6) son siempre 11 dígitos, DNI (1) siempre 8. Los
  // demás tipos (carnet de extranjería, pasaporte, etc.) tienen formato
  // variable y no se validan acá — SUNAT los valida igual, pero atajar
  // estos dos casos comunes evita gastar un correlativo y un viaje a SUNAT
  // por un typo obvio (ej. RUC de 10 dígitos).
  .refine(
    (data) => {
      if (data.cliente.tipoDoc === "6") return /^\d{11}$/.test(data.cliente.numDoc);
      if (data.cliente.tipoDoc === "1") return /^\d{8}$/.test(data.cliente.numDoc);
      return true;
    },
    {
      message: "El número de documento no coincide con el formato esperado (RUC: 11 dígitos, DNI: 8 dígitos)",
      path: ["cliente", "numDoc"],
    },
  );

export type CrearComprobanteInput = z.input<typeof crearComprobanteSchema>;

export interface CrearComprobanteResultado {
  comprobante: Awaited<ReturnType<typeof crearComprobanteEnTransaccion>>["comprobante"];
  alertaLimiteMensual: boolean;
}

async function crearComprobanteEnTransaccion(
  tx: Prisma.TransactionClient,
  data: z.output<typeof crearComprobanteSchema>,
) {
  const serie = await tx.serie.findUnique({
    where: {
      emisorId_tipoComprobante_serie: {
        emisorId: data.emisorId,
        tipoComprobante: data.tipoComprobante,
        serie: data.serie,
      },
    },
  });

  if (!serie || !serie.activo) {
    throw new SerieNoEncontradaError(data.emisorId, data.tipoComprobante, data.serie);
  }

  // Gate de facturación interna: un tenant SUSPENDIDO (impago) no puede
  // seguir emitiendo comprobantes nuevos. Se revisa antes de tocar cualquier
  // contador o correlativo — mismo criterio que el resto de los gates de esta
  // transacción.
  const emisor = await tx.emisor.findUniqueOrThrow({
    where: { id: data.emisorId },
    select: { tenantId: true, tenant: { select: { estado: true } } },
  });
  if (emisor.tenant.estado !== "ACTIVO") {
    throw new TenantSuspendidoError(emisor.tenantId);
  }

  // Para Notas de Crédito/Débito: el documento referenciado debe existir, ser
  // del mismo emisor, y estar ACEPTADO — antes de reservar nada. El refine
  // del schema ya garantiza que documentoReferenciaId viene presente para
  // estos dos tipos.
  if (data.documentoReferenciaId) {
    const referenciado = await tx.comprobante.findUnique({ where: { id: data.documentoReferenciaId } });
    if (!referenciado || referenciado.emisorId !== data.emisorId || referenciado.estado !== EstadoComprobante.ACEPTADO) {
      throw new DocumentoReferenciaInvalidoError(data.documentoReferenciaId);
    }
  }

  // Gate del límite 500/mes antes de reservar correlativo — si ya se superó,
  // no tiene sentido consumir un número de serie.
  const conteo = await registrarEmisionEnConteoMensual(tx, data.emisorId, data.fechaEmision);

  // Uso agregado del tenant (billing interno) — mismo criterio de "contar
  // antes de reservar correlativo" que el límite SEE-SFS de arriba.
  await registrarUsoMensualTenant(tx, emisor.tenantId, data.fechaEmision);

  const serieActualizada = await tx.serie.update({
    where: { id: serie.id },
    data: { correlativoActual: { increment: 1 } },
  });

  const totales = calcularTotales(data.items.map((item, index) => ({ ...item, numeroItem: index + 1 })));

  const comprobante = await tx.comprobante.create({
    data: {
      emisorId: data.emisorId,
      serieId: serie.id,
      tipoComprobante: data.tipoComprobante,
      serie: data.serie,
      correlativo: serieActualizada.correlativoActual,
      fechaEmision: data.fechaEmision,
      moneda: data.moneda,
      clienteTipoDoc: data.cliente.tipoDoc,
      clienteNumDoc: data.cliente.numDoc,
      clienteRazonSocial: data.cliente.razonSocial,
      subtotal: totales.subtotal,
      igv: totales.igv,
      total: totales.total,
      estado: EstadoComprobante.BORRADOR,
      documentoReferenciaId: data.documentoReferenciaId,
      motivoNota: data.motivoNota,
      items: { create: totales.items },
      eventos: {
        create: {
          estadoNuevo: EstadoComprobante.BORRADOR,
          detalle: { origen: "creacion", conteoMensualEmisor: conteo.cantidadEmitida },
        },
      },
    },
    include: { items: true, eventos: true },
  });

  return { comprobante, alertaLimiteMensual: conteo.alerta };
}

// Caso de uso: crea un comprobante en estado BORRADOR con su correlativo ya
// reservado. Todo ocurre en una sola transacción — si el límite mensual se
// superó o la serie no existe, no se reserva ningún correlativo.
export async function crearComprobante(input: CrearComprobanteInput): Promise<CrearComprobanteResultado> {
  const data = crearComprobanteSchema.parse(input);
  return prisma.$transaction((tx) => crearComprobanteEnTransaccion(tx, data));
}
