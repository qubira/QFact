import { NextResponse } from "next/server";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { prisma } from "@/server/db/client";
import { generarPdfDeComprobante } from "@/server/comprobantes/generarPdf";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const { id } = await params;
  const comprobante = await prisma.comprobante.findUnique({ where: { id }, include: { emisor: true } });
  if (!comprobante || comprobante.emisor.tenantId !== sesion.tenantId) {
    return new NextResponse("No encontrado", { status: 404 });
  }

  const pdf = await generarPdfDeComprobante(id);

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${comprobante.serie}-${comprobante.correlativo}.pdf"`,
    },
  });
}
