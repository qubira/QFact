"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { marcarUsoFacturado } from "@/server/billing/calcularFacturacion";

export async function marcarFacturadoAction(tenantId: string, anio: number, mes: number): Promise<void> {
  const sesion = await obtenerSesionActual();
  if (sesion?.rol !== "PLATFORM_ADMIN") {
    throw new Error("No autorizado");
  }

  await marcarUsoFacturado(tenantId, anio, mes);
  revalidatePath("/admin/facturacion");
}
