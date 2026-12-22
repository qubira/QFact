"use server";

import { revalidatePath } from "next/cache";
import { autorizarEmisor } from "@/lib/auth/permisos";
import type { EstadoAccion } from "@/lib/estadoAccion";
import { mensajeError } from "@/lib/mensajeError";
import { crearApiKey, revocarApiKey } from "@/server/tenants/apiKeys";

export async function crearApiKeyAction(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const { error, emisor } = await autorizarEmisor();
  if (!emisor) return { error };

  const nombre = String(formData.get("nombre") ?? "").trim();
  if (!nombre) {
    return { error: 'Ponle un nombre a la API key (ej. "Integración ERP")' };
  }

  const { claveTextoPlano } = await crearApiKey(emisor.id, nombre);
  revalidatePath("/dashboard/api-keys");
  return { secreto: { titulo: `API key de ${nombre}`, valor: claveTextoPlano } };
}

export async function revocarApiKeyAction(id: string): Promise<EstadoAccion> {
  const { error, emisor } = await autorizarEmisor();
  if (!emisor) return { error };

  try {
    await revocarApiKey(id, emisor.id);
  } catch (causa) {
    return { error: mensajeError(causa, "No se pudo revocar la API key") };
  }
  revalidatePath("/dashboard/api-keys");
  return {};
}
