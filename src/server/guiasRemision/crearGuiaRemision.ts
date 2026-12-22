import { z } from "zod";
import { prisma } from "@/server/db/client";
import { EstadoComprobante, Prisma, TipoComprobante } from "@/generated/prisma/client";
import { DocumentoRelacionadoInvalidoError, SerieNoEncontradaError, TenantSuspendidoError } from "@/server/errors";
import { esTransportePublico } from "@/server/sunat/catalogs/catalogo18";

const direccionSchema = z.object({
  ubigeo: z.string().regex(/^\d{6}$/, "El ubigeo de partida y de llegada debe tener 6 dígitos"),
  direccion: z.string().trim().min(1, "Completa las direcciones de partida y de llegada"),
});

const itemSchema = z.object({
  codigoProducto: z.string().optional(),
  descripcion: z.string().trim().min(1, "Cada bien necesita una descripción"),
  unidadMedida: z.string().min(1, "Cada bien necesita una unidad de medida"),
  cantidad: z.number("La cantidad de cada bien debe ser un número").positive("La cantidad de cada bien debe ser mayor a 0"),
});

// Mismo criterio que crearComprobante.ts: RUC (6) 11 dígitos, DNI (1) 8
// dígitos — atajar un typo obvio antes de gastar un correlativo.
function documentoIdentidadValido(tipoDoc: string, numDoc: string): boolean {
  if (tipoDoc === "6") return /^\d{11}$/.test(numDoc);
  if (tipoDoc === "1") return /^\d{8}$/.test(numDoc);
  return true;
}

export const crearGuiaRemisionSchema = z
  .object({
    emisorId: z.string().min(1),
    serie: z.string().min(1),
    fechaEmision: z.date(),
    destinatario: z.object({ tipoDoc: z.string().min(1), numDoc: z.string().min(1), razonSocial: z.string().min(1) }),
    motivoTraslado: z.string().min(1),
    motivoTrasladoDescripcion: z.string().optional(),
    modalidadTraslado: z.string().min(1),
    pesoBrutoTotal: z.number("Indica el peso bruto total").positive("El peso bruto debe ser mayor a 0"),
    pesoBrutoUnidadMedida: z.string().default("KGM"),
    numeroBultos: z.number().int().positive().optional(),
    fechaInicioTraslado: z.date("La fecha de inicio de traslado no es válida"),
    partida: direccionSchema,
    llegada: direccionSchema,
    transportista: z.object({ tipoDoc: z.string().min(1), numDoc: z.string().min(1), razonSocial: z.string().min(1) }).optional(),
    vehiculo: z
      .object({
        // SUNAT solo admite letras mayúsculas y números: "abc-123" se envía como "ABC123".
        placa: z
          .string()
          .transform((placa) => placa.toUpperCase().replace(/[^A-Z0-9]/g, ""))
          .pipe(z.string().regex(/^[A-Z0-9]{6,8}$/, "La placa debe tener entre 6 y 8 letras o números")),
      })
      .optional(),
    conductor: z.object({ tipoDoc: z.string().min(1), numDoc: z.string().min(1), nombres: z.string().min(1) }).optional(),
    documentoRelacionadoId: z.string().optional(),
    items: z.array(itemSchema).min(1),
  })
  .refine((data) => (esTransportePublico(data.modalidadTraslado) ? !!data.transportista : !!data.vehiculo && !!data.conductor), {
    message: "Transporte público requiere datos del transportista; transporte privado requiere vehículo y conductor",
    path: ["modalidadTraslado"],
  })
  .refine((data) => documentoIdentidadValido(data.destinatario.tipoDoc, data.destinatario.numDoc), {
    message: "El número de documento del destinatario no coincide con el formato esperado (RUC: 11 dígitos, DNI: 8 dígitos)",
    path: ["destinatario", "numDoc"],
  });

export type CrearGuiaRemisionInput = z.input<typeof crearGuiaRemisionSchema>;

async function crearGuiaRemisionEnTransaccion(
  tx: Prisma.TransactionClient,
  data: z.output<typeof crearGuiaRemisionSchema>,
) {
  const serie = await tx.serie.findUnique({
    where: {
      emisorId_tipoComprobante_serie: {
        emisorId: data.emisorId,
        tipoComprobante: TipoComprobante.GUIA_REMISION_REMITENTE,
        serie: data.serie,
      },
    },
  });
  if (!serie || !serie.activo) {
    throw new SerieNoEncontradaError(data.emisorId, TipoComprobante.GUIA_REMISION_REMITENTE, data.serie);
  }

  const emisor = await tx.emisor.findUniqueOrThrow({
    where: { id: data.emisorId },
    select: { tenantId: true, tenant: { select: { estado: true } } },
  });
  if (emisor.tenant.estado !== "ACTIVO") {
    throw new TenantSuspendidoError(emisor.tenantId);
  }

  if (data.documentoRelacionadoId) {
    const referenciado = await tx.comprobante.findUnique({ where: { id: data.documentoRelacionadoId } });
    if (!referenciado || referenciado.emisorId !== data.emisorId) {
      throw new DocumentoRelacionadoInvalidoError();
    }
  }

  const serieActualizada = await tx.serie.update({
    where: { id: serie.id },
    data: { correlativoActual: { increment: 1 } },
  });

  const guiaRemision = await tx.guiaRemision.create({
    data: {
      emisorId: data.emisorId,
      serieId: serie.id,
      serie: data.serie,
      correlativo: serieActualizada.correlativoActual,
      fechaEmision: data.fechaEmision,
      destinatarioTipoDoc: data.destinatario.tipoDoc,
      destinatarioNumDoc: data.destinatario.numDoc,
      destinatarioRazonSocial: data.destinatario.razonSocial,
      motivoTraslado: data.motivoTraslado,
      motivoTrasladoDescripcion: data.motivoTrasladoDescripcion,
      modalidadTraslado: data.modalidadTraslado,
      pesoBrutoTotal: new Prisma.Decimal(data.pesoBrutoTotal),
      pesoBrutoUnidadMedida: data.pesoBrutoUnidadMedida,
      numeroBultos: data.numeroBultos,
      fechaInicioTraslado: data.fechaInicioTraslado,
      partidaUbigeo: data.partida.ubigeo,
      partidaDireccion: data.partida.direccion,
      llegadaUbigeo: data.llegada.ubigeo,
      llegadaDireccion: data.llegada.direccion,
      transportistaTipoDoc: data.transportista?.tipoDoc,
      transportistaNumDoc: data.transportista?.numDoc,
      transportistaRazonSocial: data.transportista?.razonSocial,
      vehiculoPlaca: data.vehiculo?.placa,
      conductorTipoDoc: data.conductor?.tipoDoc,
      conductorNumDoc: data.conductor?.numDoc,
      conductorNombres: data.conductor?.nombres,
      documentoRelacionadoId: data.documentoRelacionadoId,
      estado: EstadoComprobante.BORRADOR,
      items: {
        create: data.items.map((item, index) => ({
          numeroItem: index + 1,
          codigoProducto: item.codigoProducto,
          descripcion: item.descripcion,
          unidadMedida: item.unidadMedida,
          cantidad: new Prisma.Decimal(item.cantidad),
        })),
      },
      eventos: {
        create: { estadoNuevo: EstadoComprobante.BORRADOR, detalle: { origen: "creacion" } },
      },
    },
    include: { items: true, eventos: true },
  });

  return guiaRemision;
}

// Caso de uso: crea una Guía de Remisión Remitente en BORRADOR con su
// correlativo ya reservado. No cuenta contra el límite 500/mes de SEE-SFS
// (ese límite aplica a comprobantes de pago, no a la guía) ni contra el uso
// mensual facturable a tenants todavía — ver nota en el schema.
export async function crearGuiaRemision(input: CrearGuiaRemisionInput) {
  const data = crearGuiaRemisionSchema.parse(input);
  return prisma.$transaction((tx) => crearGuiaRemisionEnTransaccion(tx, data));
}
