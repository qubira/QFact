import { NextResponse } from "next/server";
import { autenticarApiRequest } from "@/server/auth/apiAuth";
import { respuestaError } from "@/lib/api/respuestaError";
import { prisma } from "@/server/db/client";
import { generarPdfDeComprobante } from "@/server/comprobantes/generarPdf";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const emisor = await autenticarApiRequest(request);

    const { id } = await params;
    const comprobante = await prisma.comprobante.findUnique({ where: { id } });
    if (!comprobante || comprobante.emisorId !== emisor.id) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }

    const pdf = await generarPdfDeComprobante(id);

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${comprobante.serie}-${comprobante.correlativo}.pdf"`,
      },
    });
  } catch (error) {
    return respuestaError(error);
  }
}
