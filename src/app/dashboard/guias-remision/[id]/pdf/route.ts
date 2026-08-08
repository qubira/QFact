import { NextResponse } from "next/server";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { prisma } from "@/server/db/client";
import { generarPdfDeGuiaRemision } from "@/server/guiasRemision/generarPdf";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return new NextResponse("No autorizado", { status: 401 });
  }

  const { id } = await params;
  const guia = await prisma.guiaRemision.findUnique({ where: { id }, include: { emisor: true } });
  if (!guia || guia.emisor.tenantId !== sesion.tenantId) {
    return new NextResponse("No encontrado", { status: 404 });
  }

  const pdf = await generarPdfDeGuiaRemision(id);

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${guia.serie}-${guia.correlativo}.pdf"`,
    },
  });
}
