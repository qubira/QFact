"use server";

import { revalidatePath } from "next/cache";
import { sesionPlataforma, SOLO_PLATAFORMA } from "@/lib/auth/plataforma";
import type { EstadoAccion } from "@/lib/estadoAccion";
import { mensajeError } from "@/lib/mensajeError";
import { actualizarHomologacion, actualizarAmbienteSunat } from "@/server/tenants/emisores";
import { AmbienteSunat, EstadoHomologacion, type TipoComprobante } from "@/generated/prisma/enums";

export async function actualizarHomologacionAction(
  emisorId: string,
  tipoComprobante: TipoComprobante,
  _previo: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  if (!(await sesionPlataforma())) return SOLO_PLATAFORMA;

  const estado = Object.values(EstadoHomologacion).find((e) => e === formData.get("estado"));
  if (!estado) return { error: "Elige un estado válido" };
  try {
    await actualizarHomologacion(emisorId, tipoComprobante, estado);
  } catch (error) {
    return { error: mensajeError(error, "No se pudo guardar la homologación") };
  }
  revalidatePath("/admin/emisores");
  return {};
}

export async function actualizarAmbienteSunatAction(emisorId: string, ambiente: AmbienteSunat): Promise<EstadoAccion> {
  const sesion = await sesionPlataforma();
  if (!sesion) return SOLO_PLATAFORMA;

  if (!Object.values(AmbienteSunat).includes(ambiente)) return { error: "Ambiente inválido" };
  try {
    await actualizarAmbienteSunat(emisorId, ambiente, sesion.email);
  } catch (error) {
    return { error: mensajeError(error, "No se pudo cambiar el ambiente") };
  }
  revalidatePath("/admin/emisores");
  return {};
}
