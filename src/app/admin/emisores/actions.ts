"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { actualizarHomologacion, actualizarAmbienteSunat } from "@/server/tenants/emisores";
import type { TipoComprobante, EstadoHomologacion, AmbienteSunat } from "@/generated/prisma/client";

export async function actualizarHomologacionAction(
  emisorId: string,
  tipoComprobante: TipoComprobante,
  formData: FormData,
): Promise<void> {
  const sesion = await obtenerSesionActual();
  if (sesion?.rol !== "PLATFORM_ADMIN") {
    throw new Error("No autorizado");
  }

  const estado = String(formData.get("estado")) as EstadoHomologacion;
  await actualizarHomologacion(emisorId, tipoComprobante, estado);
  revalidatePath("/admin/emisores");
}

export async function actualizarAmbienteSunatAction(emisorId: string, formData: FormData): Promise<void> {
  const sesion = await obtenerSesionActual();
  if (sesion?.rol !== "PLATFORM_ADMIN") {
    throw new Error("No autorizado");
  }

  const ambiente = String(formData.get("ambiente")) as AmbienteSunat;
  await actualizarAmbienteSunat(emisorId, ambiente, sesion.email);
  revalidatePath("/admin/emisores");
}
