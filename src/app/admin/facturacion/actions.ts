"use server";

import { revalidatePath } from "next/cache";
import { sesionPlataforma, SOLO_PLATAFORMA } from "@/lib/auth/plataforma";
import type { EstadoAccion } from "@/lib/estadoAccion";
import { mensajeError } from "@/lib/mensajeError";
import { marcarUsoFacturado } from "@/server/billing/calcularFacturacion";

export async function marcarFacturadoAction(tenantId: string, anio: number, mes: number): Promise<EstadoAccion> {
  if (!(await sesionPlataforma())) return SOLO_PLATAFORMA;

  try {
    await marcarUsoFacturado(tenantId, anio, mes);
  } catch (error) {
    return { error: mensajeError(error, "No se pudo marcar como facturado") };
  }
  revalidatePath("/admin/facturacion");
  return {};
}
