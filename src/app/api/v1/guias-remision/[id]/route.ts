import { NextResponse } from "next/server";
import { autenticarApiRequest } from "@/server/auth/apiAuth";
import { respuestaError } from "@/lib/api/respuestaError";
import { prisma } from "@/server/db/client";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const emisor = await autenticarApiRequest(request);

    const { id } = await params;
    const guia = await prisma.guiaRemision.findUnique({ where: { id }, include: { items: true } });
    if (!guia || guia.emisorId !== emisor.id) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }

    return NextResponse.json({
      id: guia.id,
      serie: guia.serie,
      correlativo: guia.correlativo,
      fechaEmision: guia.fechaEmision,
      estado: guia.estado,
      ticket: guia.ticket,
      cdrCodigoRespuesta: guia.cdrCodigoRespuesta,
      cdrDescripcion: guia.cdrDescripcion,
      destinatario: {
        tipoDoc: guia.destinatarioTipoDoc,
        numDoc: guia.destinatarioNumDoc,
        razonSocial: guia.destinatarioRazonSocial,
      },
      motivoTraslado: guia.motivoTraslado,
      modalidadTraslado: guia.modalidadTraslado,
      pesoBrutoTotal: guia.pesoBrutoTotal.toString(),
      pesoBrutoUnidadMedida: guia.pesoBrutoUnidadMedida,
      fechaInicioTraslado: guia.fechaInicioTraslado,
      items: guia.items.map((item) => ({
        descripcion: item.descripcion,
        unidadMedida: item.unidadMedida,
        cantidad: item.cantidad.toString(),
      })),
    });
  } catch (error) {
    return respuestaError(error);
  }
}
