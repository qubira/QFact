import { NextResponse } from "next/server";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { anioMesPeru } from "@/lib/fechaPeru";
import { leerPeriodo } from "@/lib/periodo";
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
  const { anio, mes } = leerPeriodo(
    { anio: url.searchParams.get("anio"), mes: url.searchParams.get("mes") },
    anioMesPeru(new Date()),
  );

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
