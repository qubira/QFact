"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sesionPlataforma, SOLO_PLATAFORMA } from "@/lib/auth/plataforma";
import type { EstadoAccion } from "@/lib/estadoAccion";
import { mensajeError } from "@/lib/mensajeError";
import { crearPlan, alternarPlanActivo } from "@/server/billing/planes";

const planSchema = z.object({
  nombre: z.string().trim().min(1, "Ponle un nombre al plan"),
  comprobantesIncluidosMes: z.coerce
    .number("Indica cuántos comprobantes incluye")
    .int("Los comprobantes incluidos deben ser un número entero")
    .nonnegative("Los comprobantes incluidos no pueden ser negativos"),
  precio: z.coerce.number("Indica el precio").nonnegative("El precio no puede ser negativo"),
  precioExcedente: z.coerce
    .number("Indica el precio por excedente")
    .nonnegative("El precio por excedente no puede ser negativo"),
  moneda: z.enum(["PEN", "USD"], "Elige la moneda"),
});

export async function crearPlanAction(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  if (!(await sesionPlataforma())) return SOLO_PLATAFORMA;

  try {
    await crearPlan(planSchema.parse(Object.fromEntries(formData)));
  } catch (error) {
    return { error: mensajeError(error, "No se pudo crear el plan") };
  }
  revalidatePath("/admin/planes");
  return { ok: "Plan creado." };
}

export async function alternarPlanActivoAction(id: string, activo: boolean): Promise<EstadoAccion> {
  if (!(await sesionPlataforma())) return SOLO_PLATAFORMA;

  try {
    await alternarPlanActivo(id, activo);
  } catch (error) {
    return { error: mensajeError(error, "No se pudo actualizar el plan") };
  }
  revalidatePath("/admin/planes");
  return {};
}
