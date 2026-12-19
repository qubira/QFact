import { NextResponse } from "next/server";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { anioMesPeru } from "@/lib/fechaPeru";
import { generarCsvRegistroVentas, obtenerReporteTributarioMensual } from "@/server/tributos/reporteMensual";

export async function GET(request: Request) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return NextResponse.json({ error: "Emisor no encontrado" }, { status: 404 });
  }

  const url = new URL(request.url);
  const actual = anioMesPeru(new Date());
  const anio = Number(url.searchParams.get("anio")) || actual.anio;
  const mes = Math.min(Math.max(Number(url.searchParams.get("mes")) || actual.mes, 1), 12);

  const reporte = await obtenerReporteTributarioMensual(emisor.id, anio, mes);
  const csv = generarCsvRegistroVentas(reporte);
  const periodo = `${anio}-${String(mes).padStart(2, "0")}`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="registro-ventas-${emisor.ruc}-${periodo}.csv"`,
    },
  });
}
