import { z } from "zod";
import { prisma } from "@/server/db/client";
import { EstadoComprobante, Prisma, TipoComprobante } from "@/generated/prisma/client";
import {
  AfectacionIgvNoPermitidaEnRegimenError,
  ClienteInvalidoParaComprobanteError,
  ComprobanteNoPermitidoPorRegimenError,
  CuotasInvalidasError,
  DocumentoReferenciaInvalidoError,
  SerieNoEncontradaError,
  TenantSuspendidoError,
} from "@/server/errors";
import { registrarEmisionEnConteoMensual } from "@/server/billing/conteoMensual";
import { registrarUsoMensualTenant } from "@/server/billing/tenantUsoMensual";
import {
  esAfectacionPermitidaEnRegimen,
  esComprobantePermitidoEnRegimen,
} from "@/server/sunat/regimenes";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { TOPE_BOLETA_SIN_DOCUMENTO } from "@/server/sunat/catalogs/catalogo06";
import { CODIGOS_AFECTACION_VALIDOS } from "@/server/sunat/catalogs/tipoAfectacionIgv";
import { calcularTotales } from "./calculos";

const itemSchema = z.object({
  codigoProducto: z.string().optional(),
  descripcion: z.string().trim().min(1, "Cada ítem necesita una descripción"),
  unidadMedida: z.string().min(1, "Cada ítem necesita una unidad de medida"),
  cantidad: z.number("La cantidad de cada ítem debe ser un número").positive("La cantidad de cada ítem debe ser mayor a 0"),
  valorUnitario: z
    .number("El valor unitario de cada ítem debe ser un número")
    .nonnegative("El valor unitario no puede ser negativo"),
  tipoAfectacionIgv: z
    .string()
    .refine((codigo) => CODIGOS_AFECTACION_VALIDOS.has(codigo), "Código de afectación IGV inválido (catálogo 07)"),
});

const cuotaSchema = z.object({
  monto: z.string().refine((v) => Number(v) > 0, "El monto de cada cuota debe ser mayor a 0"),
  fechaVencimiento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha de vencimiento debe ser YYYY-MM-DD"),
});

// Explícito en vez de z.nativeEnum(TipoComprobante): este módulo solo crea
// comprobantes de pago (con subtotal/igv/total/cliente). GUIA_REMISION_REMITENTE
// se crea por server/guiasRemision/crearGuiaRemision.ts.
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
      numDoc: z.string().min(1, "Falta el número de documento del cliente"),
      razonSocial: z.string().trim().min(1, "Falta la razón social o el nombre del cliente"),
    }),
    items: z.array(itemSchema).min(1, "Agrega al menos un ítem"),
    condicionPago: z.enum(["Contado", "Credito"]).default("Contado"),
    cuotas: z.array(cuotaSchema).optional(),
    // Notas de crédito/débito: comprobante que están afectando y motivo (catálogo 09/10).
    documentoReferenciaId: z.string().optional(),
    motivoNota: z.string().optional(),
  })
  .refine(
    (data) => {
      const esNota =
        data.tipoComprobante === TipoComprobante.NOTA_CREDITO || data.tipoComprobante === TipoComprobante.NOTA_DEBITO;
      return !esNota || (!!data.documentoReferenciaId && !!data.motivoNota);
    },
    {
      message: "Nota de Crédito/Débito requiere documentoReferenciaId y motivoNota",
      path: ["documentoReferenciaId"],
    },
  )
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
  )
  .refine(
    (data) => {
      if (data.condicionPago === "Credito") {
        return Array.isArray(data.cuotas) && data.cuotas.length > 0;
      }
      return true;
    },
    {
      message: "Para forma de pago a Crédito debes ingresar al menos una cuota con monto y fecha de vencimiento",
      path: ["cuotas"],
    },
  );

export type CrearComprobanteInput = z.input<typeof crearComprobanteSchema>;

export interface CrearComprobanteResultado {
  comprobante: Awaited<ReturnType<typeof crearComprobanteEnTransaccion>>["comprobante"];
  alertaLimiteMensual: boolean;
}

// Resuelve la serie activa apropiada: para Notas de Crédito/Débito asegura que
// el prefijo (F o B) coincida con el del documento referenciado, como exige SUNAT.
export async function resolverSerieParaComprobante(
  emisorId: string,
  tipoComprobante: CrearComprobanteInput["tipoComprobante"],
  documentoReferenciaId?: string,
  serieSolicitada?: string,
) {
  if (serieSolicitada) {
    return prisma.serie.findFirst({
      where: { emisorId, tipoComprobante, serie: serieSolicitada.toUpperCase(), activo: true },
    });
  }

  if (
    (tipoComprobante === TipoComprobante.NOTA_CREDITO || tipoComprobante === TipoComprobante.NOTA_DEBITO) &&
    documentoReferenciaId
  ) {
    const referenciado = await prisma.comprobante.findUnique({
      where: { id: documentoReferenciaId },
      select: { serie: true },
    });
    const prefijo = referenciado?.serie?.charAt(0).toUpperCase();
    if (prefijo === "F" || prefijo === "B") {
      return prisma.serie.findFirst({
        where: {
          emisorId,
          tipoComprobante,
          activo: true,
          serie: { startsWith: prefijo },
        },
        orderBy: { serie: "asc" },
      });
    }
  }

  return prisma.serie.findFirst({
    where: { emisorId, tipoComprobante, activo: true },
    orderBy: { serie: "asc" },
  });
}

export function validarCuotas(
  cuotas: Array<{ monto: string; fechaVencimiento: string }>,
  total: Prisma.Decimal,
  fechaEmision: Date,
) {
  const suma = cuotas.reduce((acc, c) => acc.plus(new Prisma.Decimal(c.monto).toDecimalPlaces(2)), new Prisma.Decimal(0));
  if (suma.greaterThan(total)) {
    throw new CuotasInvalidasError(
      `Las cuotas suman ${suma.toFixed(2)} y el comprobante es por ${total.toFixed(2)}. Ajusta los montos.`,
    );
  }
  const emision = formatearFechaPeru(fechaEmision);
  if (cuotas.some((c) => c.fechaVencimiento <= emision)) {
    throw new CuotasInvalidasError("Cada cuota debe vencer después de la fecha de emisión.");
  }
}

async function crearComprobanteEnTransaccion(
  tx: Prisma.TransactionClient,
  data: z.output<typeof crearComprobanteSchema>,
) {
  // Gate de facturación interna y régimen tributario (NRUS / RER / RMT / RG)
  const emisor = await tx.emisor.findUniqueOrThrow({
    where: { id: data.emisorId },
    select: {
      tenantId: true,
      regimenTributario: true,
      tenant: { select: { estado: true } },
    },
  });
  if (emisor.tenant.estado !== "ACTIVO") {
    throw new TenantSuspendidoError(emisor.tenantId);
  }

  // Gate de régimen tributario SUNAT: ej. NRUS no puede emitir Facturas.
  if (!esComprobantePermitidoEnRegimen(emisor.regimenTributario, data.tipoComprobante)) {
    throw new ComprobanteNoPermitidoPorRegimenError(emisor.regimenTributario, data.tipoComprobante);
  }

  // Gate de afectación IGV según régimen: ej. NRUS no discrimina IGV gravado.
  for (const item of data.items) {
    if (!esAfectacionPermitidaEnRegimen(emisor.regimenTributario, item.tipoAfectacionIgv)) {
      throw new AfectacionIgvNoPermitidaEnRegimenError(emisor.regimenTributario, item.tipoAfectacionIgv);
    }
  }

  // Regla SUNAT de documento del cliente:
  // - Factura exige RUC (código 6, 11 dígitos).
  if (data.tipoComprobante === TipoComprobante.FACTURA && data.cliente.tipoDoc !== "6") {
    throw new ClienteInvalidoParaComprobanteError(
      "Para emitir una Factura el cliente debe identificarse con RUC (11 dígitos).",
    );
  }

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

  // Para Notas de Crédito/Débito: el documento referenciado debe existir, ser
  // del mismo emisor, estar ACEPTADO/OBSERVADO y su serie (F/B) debe coincidir
  // con el prefijo de serie de la nota (exigencia estricta de SUNAT).
  if (data.documentoReferenciaId) {
    const referenciado = await tx.comprobante.findUnique({ where: { id: data.documentoReferenciaId } });
    if (
      !referenciado ||
      referenciado.emisorId !== data.emisorId ||
      (referenciado.estado !== EstadoComprobante.ACEPTADO && referenciado.estado !== EstadoComprobante.OBSERVADO)
    ) {
      throw new DocumentoReferenciaInvalidoError(data.documentoReferenciaId);
    }

    const prefijoRef = referenciado.serie.charAt(0).toUpperCase();
    const prefijoNota = data.serie.charAt(0).toUpperCase();
    if ((prefijoRef === "F" || prefijoRef === "B") && prefijoRef !== prefijoNota) {
      throw new ClienteInvalidoParaComprobanteError(
        `La serie de la nota (${data.serie}) debe empezar con "${prefijoRef}" porque afecta al comprobante ${referenciado.serie}-${referenciado.correlativo}.`,
      );
    }
  }

  const totales = calcularTotales(data.items.map((item, index) => ({ ...item, numeroItem: index + 1 })));

  // Regla SUNAT para Boletas: si el importe total es >= S/ 700, se exige documento de identidad.
  if (
    data.tipoComprobante === TipoComprobante.BOLETA &&
    data.cliente.tipoDoc === "-" &&
    totales.total.toNumber() >= TOPE_BOLETA_SIN_DOCUMENTO
  ) {
    throw new ClienteInvalidoParaComprobanteError(
      `Las Boletas por S/ ${TOPE_BOLETA_SIN_DOCUMENTO}.00 o más requieren identificar al cliente con DNI, Carnet de Extranjería, Pasaporte o RUC.`,
    );
  }

  // SUNAT valida las cuotas contra el importe total: no pueden sumar más que
  // el comprobante, y cada una vence después de la fecha de emisión.
  if (data.condicionPago === "Credito" && data.cuotas) {
    validarCuotas(data.cuotas, totales.total, data.fechaEmision);
  }

  // Gate del límite 500/mes antes de reservar correlativo.
  const conteo = await registrarEmisionEnConteoMensual(tx, data.emisorId, data.fechaEmision);

  // Uso agregado del tenant (billing interno).
  await registrarUsoMensualTenant(tx, emisor.tenantId, data.fechaEmision);

  const serieActualizada = await tx.serie.update({
    where: { id: serie.id },
    data: { correlativoActual: { increment: 1 } },
  });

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
      condicionPago: data.condicionPago,
      cuotas: data.condicionPago === "Credito" && data.cuotas ? data.cuotas : Prisma.JsonNull,
      estado: EstadoComprobante.BORRADOR,
      documentoReferenciaId: data.documentoReferenciaId,
      motivoNota: data.motivoNota,
      items: { create: totales.items },
      eventos: {
        create: {
          estadoNuevo: EstadoComprobante.BORRADOR,
          detalle: {
            origen: "creacion",
            regimenTributario: emisor.regimenTributario,
            condicionPago: data.condicionPago,
            conteoMensualEmisor: conteo.cantidadEmitida,
          },
        },
      },
    },
    include: { items: true, eventos: true },
  });

  return { comprobante, alertaLimiteMensual: conteo.alerta };
}

export async function crearComprobante(input: CrearComprobanteInput): Promise<CrearComprobanteResultado> {
  const data = crearComprobanteSchema.parse(input);
  return prisma.$transaction((tx) => crearComprobanteEnTransaccion(tx, data));
}
