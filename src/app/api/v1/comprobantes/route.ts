import { NextResponse } from "next/server";
import { z } from "zod";
import { TipoComprobante } from "@/generated/prisma/client";
import { autenticarApiRequest } from "@/server/auth/apiAuth";
import { respuestaError } from "@/lib/api/respuestaError";
import { prisma } from "@/server/db/client";
import { crearComprobante, resolverSerieParaComprobante } from "@/server/comprobantes/crearComprobante";
import { firmarComprobante } from "@/server/comprobantes/firmarComprobante";
import { enviarComprobante } from "@/server/comprobantes/enviarComprobante";
import { REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";

const itemSchema = z.object({
  descripcion: z.string().min(1),
  unidadMedida: z.string().min(1).default("ZZ"),
  cantidad: z.number().positive(),
  valorUnitario: z.number().nonnegative(),
  tipoAfectacionIgv: z.string().min(1).optional(),
  codigoProducto: z.string().optional(),
});

const cuotaSchema = z.object({
  monto: z.string().min(1),
  fechaVencimiento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const TIPOS_COMPROBANTE_DE_PAGO = [
  TipoComprobante.FACTURA,
  TipoComprobante.BOLETA,
  TipoComprobante.NOTA_CREDITO,
  TipoComprobante.NOTA_DEBITO,
] as const;

const bodySchema = z.object({
  tipoComprobante: z.enum(TIPOS_COMPROBANTE_DE_PAGO),
  serie: z.string().length(4).optional(),
  moneda: z.string().length(3).default("PEN"),
  condicionPago: z.enum(["Contado", "Credito"]).default("Contado"),
  cuotas: z.array(cuotaSchema).optional(),
  cliente: z.object({
    tipoDoc: z.string().min(1),
    numDoc: z.string().min(1),
    razonSocial: z.string().min(1),
  }),
  items: z.array(itemSchema).min(1),
  documentoReferenciaId: z.string().optional(),
  motivoNota: z.string().optional(),
});

// POST /api/v1/comprobantes — crea, firma y envía a SUNAT en una sola llamada.
export async function POST(request: Request) {
  try {
    const emisor = await autenticarApiRequest(request);

    const json = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Body inválido", detalles: parsed.error.flatten() }, { status: 400 });
    }
    const data = parsed.data;

    const serie = await resolverSerieParaComprobante(
      emisor.id,
      data.tipoComprobante,
      data.documentoReferenciaId,
      data.serie,
    );
    if (!serie) {
      return NextResponse.json(
        { error: `No hay una serie activa compatible para ${data.tipoComprobante}` },
        { status: 422 },
      );
    }

    const afectacionDefecto = REGIMENES_TRIBUTARIOS[emisor.regimenTributario].afectacionIgvDefecto;

    const resultado = await crearComprobante({
      emisorId: emisor.id,
      tipoComprobante: data.tipoComprobante,
      serie: serie.serie,
      fechaEmision: new Date(),
      moneda: data.moneda,
      condicionPago: data.condicionPago,
      cuotas: data.cuotas,
      cliente: data.cliente,
      items: data.items.map((item) => ({
        ...item,
        tipoAfectacionIgv: item.tipoAfectacionIgv ?? afectacionDefecto,
      })),
      documentoReferenciaId: data.documentoReferenciaId,
      motivoNota: data.motivoNota,
    });
    const comprobanteId = resultado.comprobante.id;

    try {
      const enviado = await firmarYEnviar(comprobanteId);
      return NextResponse.json(serializar(enviado), { status: 201 });
    } catch (error) {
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
        condicionPago: c.condicionPago,
        total: c.total.toString(),
        estado: c.estado,
      })),
    });
  } catch (error) {
    return respuestaError(error);
  }
}
