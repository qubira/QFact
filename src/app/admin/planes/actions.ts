"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { crearPlan, alternarPlanActivo } from "@/server/billing/planes";

export interface CrearPlanState {
  error?: string;
}

async function exigirPlatformAdmin() {
  const sesion = await obtenerSesionActual();
  if (sesion?.rol !== "PLATFORM_ADMIN") {
    throw new Error("No autorizado");
  }
}

export async function crearPlanAction(_prevState: CrearPlanState, formData: FormData): Promise<CrearPlanState> {
  await exigirPlatformAdmin();

  const nombre = String(formData.get("nombre") ?? "").trim();
  const comprobantesIncluidosMes = Number(formData.get("comprobantesIncluidosMes"));
  const precio = Number(formData.get("precio"));
  const precioExcedente = Number(formData.get("precioExcedente") ?? 0);
  const moneda = String(formData.get("moneda") ?? "PEN").trim();

  if (!nombre || !Number.isFinite(comprobantesIncluidosMes) || !Number.isFinite(precio)) {
    return { error: "Completa nombre, comprobantes incluidos y precio" };
  }

  await crearPlan({ nombre, comprobantesIncluidosMes, precio, precioExcedente, moneda });
  revalidatePath("/admin/planes");
  return {};
}

export async function alternarPlanActivoAction(id: string, activo: boolean): Promise<void> {
  await exigirPlatformAdmin();
  await alternarPlanActivo(id, activo);
  revalidatePath("/admin/planes");
}
