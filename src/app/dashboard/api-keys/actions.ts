"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorPrincipal } from "@/server/tenants/emisores";
import { crearApiKey, revocarApiKey } from "@/server/tenants/apiKeys";

export interface CrearApiKeyState {
  error?: string;
  claveTextoPlano?: string;
}

export async function crearApiKeyAction(
  _prevState: CrearApiKeyState,
  formData: FormData,
): Promise<CrearApiKeyState> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return { error: "Sesión inválida" };
  }

  const emisor = await obtenerEmisorPrincipal(sesion.tenantId);
  if (!emisor) {
    return { error: "No hay un emisor registrado para tu cuenta" };
  }

  const nombre = String(formData.get("nombre") ?? "").trim();
  if (!nombre) {
    return { error: "Ponle un nombre a la API key (ej. \"Integración ERP\")" };
  }

  const { claveTextoPlano } = await crearApiKey(emisor.id, nombre);
  revalidatePath("/dashboard/api-keys");
  return { claveTextoPlano };
}

export async function revocarApiKeyAction(id: string): Promise<void> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    throw new Error("Sesión inválida");
  }

  const emisor = await obtenerEmisorPrincipal(sesion.tenantId);
  if (!emisor) {
    throw new Error("No hay un emisor registrado para tu cuenta");
  }

  await revocarApiKey(id, emisor.id);
  revalidatePath("/dashboard/api-keys");
}
