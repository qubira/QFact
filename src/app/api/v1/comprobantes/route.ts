import { NextResponse } from "next/server";
import { z } from "zod";
import { TipoComprobante } from "@/generated/prisma/client";
import { autenticarApiRequest } from "@/server/auth/apiAuth";
import { respuestaError } from "@/lib/api/respuestaError";
import { prisma } from "@/server/db/client";
import { crearComprobante } from "@/server/comprobantes/crearComprobante";
import { firmarComprobante } from "@/server/comprobantes/firmarComprobante";
import { enviarComprobante } from "@/server/comprobantes/enviarComprobante";

const itemSchema = z.object({
  descripcion: z.string().min(1),
  unidadMedida: z.string().min(1).default("ZZ"),
  cantidad: z.number().positive(),
  valorUnitario: z.number().nonnegative(),
  tipoAfectacionIgv: z.string().min(1).default("10"),
  codigoProducto: z.string().optional(),
});

// Solo comprobantes de pago — Guía de Remisión no tiene API todavía (ver
// gap analysis) y de todos modos no encaja en este body (sin monto/cliente).
const TIPOS_COMPROBANTE_DE_PAGO = [
  TipoComprobante.FACTURA,
  TipoComprobante.BOLETA,
  TipoComprobante.NOTA_CREDITO,
  TipoComprobante.NOTA_DEBITO,
] as const;

const bodySchema = z.object({
  tipoComprobante: z.enum(TIPOS_COMPROBANTE_DE_PAGO),
  moneda: z.string().length(3).default("PEN"),
  cliente: z.object({
    tipoDoc: z.string().min(1),
    numDoc: z.string().min(1),
    razonSocial: z.string().min(1),
  }),
  items: z.array(itemSchema).min(1),
  // Requeridos si tipoComprobante es NOTA_CREDITO/NOTA_DEBITO — validado en
  // server/comprobantes/crearComprobante.ts, no acá (una sola fuente de verdad).
  documentoReferenciaId: z.string().optional(),
  motivoNota: z.string().optional(),
});

// POST /api/v1/comprobantes — crea, firma y envía a SUNAT en una sola
// llamada (equivalente a lo que hace el formulario del panel).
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
      where: { emisorId: emisor.id, tipoComprobante: data.tipoComprobante, activo: true },
    });
    if (!serie) {
      return NextResponse.json({ error: `No hay una serie activa para ${data.tipoComprobante}` }, { status: 422 });
    }

    const resultado = await crearComprobante({
      emisorId: emisor.id,
      tipoComprobante: data.tipoComprobante,
      serie: serie.serie,
      fechaEmision: new Date(),
      moneda: data.moneda,
      cliente: data.cliente,
      items: data.items,
      documentoReferenciaId: data.documentoReferenciaId,
      motivoNota: data.motivoNota,
    });
    const comprobanteId = resultado.comprobante.id;

    try {
      const enviado = await firmarYEnviar(comprobanteId);
      return NextResponse.json(serializar(enviado), { status: 201 });
    } catch (error) {
      // El comprobante ya existe (correlativo consumido) aunque firmar/enviar
      // haya fallado — se devuelve igual, con una advertencia, en vez de un
      // 500 que esconde que el registro sí se creó.
      const actual = await prisma.comprobante.findUniqueOrThrow({ where: { id: comprobanteId } });
      return NextResponse.json(
        { ...serializar(actual), warning: error instanceof Error ? error.message : "Falló firmar/enviar" },
        { status: 201 },
      );
    }
  } catch (error) {
    return respuestaError(error);
  }
}

async function firmarYEnviar(comprobanteId: string) {
  await firmarComprobante(comprobanteId);
  return enviarComprobante(comprobanteId);
}

function serializar(c: {
  id: string;
  tipoComprobante: TipoComprobante;
  serie: string;
  correlativo: number;
  estado: string;
  total: { toString(): string };
  cdrCodigoRespuesta: string | null;
  cdrDescripcion: string | null;
}) {
  return {
    id: c.id,
    tipoComprobante: c.tipoComprobante,
    serie: c.serie,
    correlativo: c.correlativo,
    estado: c.estado,
    total: c.total.toString(),
    cdrCodigoRespuesta: c.cdrCodigoRespuesta,
    cdrDescripcion: c.cdrDescripcion,
  };
}

// GET /api/v1/comprobantes?limit=20 — lista los comprobantes del emisor
// dueño de la API key, más recientes primero.
export async function GET(request: Request) {
  try {
    const emisor = await autenticarApiRequest(request);

    const url = new URL(request.url);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 20), 1), 100);

    const comprobantes = await prisma.comprobante.findMany({
      where: { emisorId: emisor.id },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return NextResponse.json({
      data: comprobantes.map((c) => ({
        id: c.id,
        tipoComprobante: c.tipoComprobante,
        serie: c.serie,
        correlativo: c.correlativo,
        fechaEmision: c.fechaEmision,
        moneda: c.moneda,
        total: c.total.toString(),
        estado: c.estado,
      })),
    });
  } catch (error) {
    return respuestaError(error);
  }
}
