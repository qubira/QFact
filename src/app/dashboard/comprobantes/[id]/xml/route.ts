import { NextResponse } from "next/server";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { prisma } from "@/server/db/client";
import { nombreArchivo } from "@/server/sunat/ubl";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const comprobante = await prisma.comprobante.findUnique({
    where: { id },
    include: { emisor: true },
  });

  if (!comprobante || comprobante.emisor.tenantId !== sesion.tenantId) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  if (!comprobante.xmlFirmado) {
    return NextResponse.json({ error: "Este comprobante todavía no tiene XML firmado" }, { status: 404 });
  }

  const nombre = nombreArchivo(
    comprobante.emisor.ruc,
    comprobante.tipoComprobante,
    comprobante.serie,
    comprobante.correlativo,
  );

  return new NextResponse(comprobante.xmlFirmado, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombre}.xml"`,
    },
  });
}
