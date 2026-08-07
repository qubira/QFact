import { NextResponse } from "next/server";
import { autenticarApiRequest } from "@/server/auth/apiAuth";
import { respuestaError } from "@/lib/api/respuestaError";
import { prisma } from "@/server/db/client";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const emisor = await autenticarApiRequest(request);

    const { id } = await params;
    const comprobante = await prisma.comprobante.findUnique({ where: { id }, include: { items: true } });
    if (!comprobante || comprobante.emisorId !== emisor.id) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }

    return NextResponse.json({
      id: comprobante.id,
      tipoComprobante: comprobante.tipoComprobante,
      serie: comprobante.serie,
      correlativo: comprobante.correlativo,
      fechaEmision: comprobante.fechaEmision,
      estado: comprobante.estado,
      moneda: comprobante.moneda,
      subtotal: comprobante.subtotal.toString(),
      igv: comprobante.igv.toString(),
      total: comprobante.total.toString(),
      cdrCodigoRespuesta: comprobante.cdrCodigoRespuesta,
      cdrDescripcion: comprobante.cdrDescripcion,
      cliente: {
        tipoDoc: comprobante.clienteTipoDoc,
        numDoc: comprobante.clienteNumDoc,
        razonSocial: comprobante.clienteRazonSocial,
      },
      items: comprobante.items.map((item) => ({
        descripcion: item.descripcion,
        unidadMedida: item.unidadMedida,
        cantidad: item.cantidad.toString(),
        valorUnitario: item.valorUnitario.toString(),
        totalItem: item.totalItem.toString(),
      })),
    });
  } catch (error) {
    return respuestaError(error);
  }
}
