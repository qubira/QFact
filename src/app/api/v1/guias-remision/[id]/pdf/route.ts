import { NextResponse } from "next/server";
import { autenticarApiRequest } from "@/server/auth/apiAuth";
import { respuestaError } from "@/lib/api/respuestaError";
import { prisma } from "@/server/db/client";
import { generarPdfDeGuiaRemision } from "@/server/guiasRemision/generarPdf";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const emisor = await autenticarApiRequest(request);

    const { id } = await params;
    const guia = await prisma.guiaRemision.findUnique({ where: { id } });
    if (!guia || guia.emisorId !== emisor.id) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }

    const pdf = await generarPdfDeGuiaRemision(id);

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${guia.serie}-${guia.correlativo}.pdf"`,
      },
    });
  } catch (error) {
    return respuestaError(error);
  }
}
