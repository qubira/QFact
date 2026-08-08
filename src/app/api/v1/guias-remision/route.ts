import { NextResponse } from "next/server";
import { z } from "zod";
import { TipoComprobante } from "@/generated/prisma/client";
import { autenticarApiRequest } from "@/server/auth/apiAuth";
import { respuestaError } from "@/lib/api/respuestaError";
import { prisma } from "@/server/db/client";
import { crearGuiaRemision } from "@/server/guiasRemision/crearGuiaRemision";
import { firmarGuiaRemision } from "@/server/guiasRemision/firmarGuiaRemision";
import { enviarGuiaRemision } from "@/server/guiasRemision/enviarGuiaRemision";

const direccionSchema = z.object({ ubigeo: z.string().min(1), direccion: z.string().min(1) });
const personaSchema = z.object({ tipoDoc: z.string().min(1), numDoc: z.string().min(1), razonSocial: z.string().min(1) });

const itemSchema = z.object({
  descripcion: z.string().min(1),
  unidadMedida: z.string().min(1).default("NIU"),
  cantidad: z.number().positive(),
  codigoProducto: z.string().optional(),
});

const bodySchema = z.object({
  destinatario: personaSchema,
  motivoTraslado: z.string().min(1),
  motivoTrasladoDescripcion: z.string().optional(),
  modalidadTraslado: z.string().min(1),
  pesoBrutoTotal: z.number().positive(),
  pesoBrutoUnidadMedida: z.string().default("KGM"),
  numeroBultos: z.number().int().positive().optional(),
  fechaInicioTraslado: z.coerce.date(),
  partida: direccionSchema,
  llegada: direccionSchema,
  transportista: z.object({ tipoDoc: z.string().min(1), numDoc: z.string().min(1), razonSocial: z.string().min(1) }).optional(),
  vehiculo: z.object({ placa: z.string().min(1) }).optional(),
  conductor: z.object({ tipoDoc: z.string().min(1), numDoc: z.string().min(1), nombres: z.string().min(1) }).optional(),
  documentoRelacionadoId: z.string().optional(),
  items: z.array(itemSchema).min(1),
});

// POST /api/v1/guias-remision — crea, firma y envía a SUNAT en una sola
// llamada (mismo criterio que POST /api/v1/comprobantes). El envío es
// asíncrono (ticket) — puede volver ENVIADO sin CDR todavía; hay que
// consultar GET /api/v1/guias-remision/:id después.
export async function POST(request: Request) {
  try {
    const emisor = await autenticarApiRequest(request);

    const json = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Body inválido", detalles: parsed.error.flatten() }, { status: 400 });
    }
    const data = parsed.data;

    const serie = await prisma.serie.findFirst({
      where: { emisorId: emisor.id, tipoComprobante: TipoComprobante.GUIA_REMISION_REMITENTE, activo: true },
    });
    if (!serie) {
      return NextResponse.json({ error: "El emisor no tiene una serie activa para Guía de Remisión" }, { status: 422 });
    }

    const resultado = await crearGuiaRemision({
      emisorId: emisor.id,
      serie: serie.serie,
      fechaEmision: new Date(),
      destinatario: data.destinatario,
      motivoTraslado: data.motivoTraslado,
      motivoTrasladoDescripcion: data.motivoTrasladoDescripcion,
      modalidadTraslado: data.modalidadTraslado,
      pesoBrutoTotal: data.pesoBrutoTotal,
      pesoBrutoUnidadMedida: data.pesoBrutoUnidadMedida,
      numeroBultos: data.numeroBultos,
      fechaInicioTraslado: data.fechaInicioTraslado,
      partida: data.partida,
      llegada: data.llegada,
      transportista: data.transportista,
      vehiculo: data.vehiculo,
      conductor: data.conductor,
      documentoRelacionadoId: data.documentoRelacionadoId,
      items: data.items,
    });
    const guiaRemisionId = resultado.id;

    try {
      await firmarGuiaRemision(guiaRemisionId);
      const enviada = await enviarGuiaRemision(guiaRemisionId);
      return NextResponse.json(serializar(enviada), { status: 201 });
    } catch (error) {
      const actual = await prisma.guiaRemision.findUniqueOrThrow({ where: { id: guiaRemisionId } });
      return NextResponse.json(
        { ...serializar(actual), warning: error instanceof Error ? error.message : "Falló firmar/enviar" },
        { status: 201 },
      );
    }
  } catch (error) {
    return respuestaError(error);
  }
}

function serializar(g: {
  id: string;
  serie: string;
  correlativo: number;
  estado: string;
  ticket: string | null;
  cdrCodigoRespuesta: string | null;
  cdrDescripcion: string | null;
}) {
  return {
    id: g.id,
    serie: g.serie,
    correlativo: g.correlativo,
    estado: g.estado,
    ticket: g.ticket,
    cdrCodigoRespuesta: g.cdrCodigoRespuesta,
    cdrDescripcion: g.cdrDescripcion,
  };
}

// GET /api/v1/guias-remision?limit=20 — lista las guías del emisor dueño de
// la API key, más recientes primero.
export async function GET(request: Request) {
  try {
    const emisor = await autenticarApiRequest(request);

    const url = new URL(request.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 20), 1), 100);

    const guias = await prisma.guiaRemision.findMany({
      where: { emisorId: emisor.id },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return NextResponse.json({
      data: guias.map((g) => ({
        id: g.id,
        serie: g.serie,
        correlativo: g.correlativo,
        fechaEmision: g.fechaEmision,
        estado: g.estado,
        destinatarioRazonSocial: g.destinatarioRazonSocial,
      })),
    });
  } catch (error) {
    return respuestaError(error);
  }
}
