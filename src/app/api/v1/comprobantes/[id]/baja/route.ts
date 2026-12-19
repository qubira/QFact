import { NextResponse } from "next/server";
import { z } from "zod";
import { autenticarApiRequest } from "@/server/auth/apiAuth";
import { respuestaError } from "@/lib/api/respuestaError";
import { prisma } from "@/server/db/client";
import { consultarEstadoComunicacionBaja, crearYEnviarComunicacionBaja } from "@/server/comprobantes/bajas";

const bodySchema = z.object({
  motivo: z.string().min(3, "Indica un motivo de al menos 3 caracteres"),
});

// POST /api/v1/comprobantes/:id/baja — genera y envía Comunicación de Baja (RA) a SUNAT.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const emisor = await autenticarApiRequest(request);
    const { id } = await params;

    const json = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Body inválido", detalles: parsed.error.flatten() }, { status: 400 });
    }

    const baja = await crearYEnviarComunicacionBaja({
      emisorId: emisor.id,
      comprobanteId: id,
      motivo: parsed.data.motivo,
    });

    return NextResponse.json(
      {
        id: baja.id,
        identificador: baja.identificador,
        estado: baja.estado,
        ticket: baja.ticket,
        cdrCodigoRespuesta: baja.cdrCodigoRespuesta,
        cdrDescripcion: baja.cdrDescripcion,
      },
      { status: 201 },
    );
  } catch (error) {
    return respuestaError(error);
  }
}

// GET /api/v1/comprobantes/:id/baja — consulta el estado de la última baja (actualizando el ticket si sigue ENVIADO).
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const emisor = await autenticarApiRequest(request);
    const { id } = await params;

    let baja = await prisma.comunicacionBaja.findFirst({
      where: { comprobanteId: id, emisorId: emisor.id },
      orderBy: { createdAt: "desc" },
    });

    if (!baja) {
      return NextResponse.json({ error: "No existe una comunicación de baja para este comprobante" }, { status: 404 });
    }

    if (baja.estado === "ENVIADO" && baja.ticket) {
      baja = await consultarEstadoComunicacionBaja(baja.id);
    }

    return NextResponse.json({
      id: baja.id,
      identificador: baja.identificador,
      estado: baja.estado,
      ticket: baja.ticket,
      cdrCodigoRespuesta: baja.cdrCodigoRespuesta,
      cdrDescripcion: baja.cdrDescripcion,
    });
  } catch (error) {
    return respuestaError(error);
  }
}
