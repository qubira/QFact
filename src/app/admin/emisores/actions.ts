"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { actualizarHomologacion } from "@/server/tenants/emisores";
import type { TipoComprobante, EstadoHomologacion } from "@/generated/prisma/client";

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
