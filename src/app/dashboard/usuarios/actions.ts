"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import {
  crearUsuarioTenant,
  resetearPasswordUsuario,
  alternarActivoUsuario,
  type RolAsignableEnTenant,
} from "@/server/tenants/usuarios";

// Todas las acciones acá abajo usan sesion.tenantId, nunca un tenantId que
// venga del cliente — un TENANT_ADMIN solo puede gestionar su propio tenant.
async function exigirTenantAdmin() {
  const sesion = await obtenerSesionActual();
  if (sesion?.rol !== "TENANT_ADMIN" || !sesion.tenantId) {
    throw new Error("No autorizado");
  }
  return sesion;
}

export interface CrearUsuarioState {
  error?: string;
  passwordTemporal?: string;
  email?: string;
}

export async function crearUsuarioAction(
  _prevState: CrearUsuarioState,
  formData: FormData,
): Promise<CrearUsuarioState> {
  const sesion = await exigirTenantAdmin();

  const email = String(formData.get("email") ?? "").trim();
  const rol = String(formData.get("rol") ?? "") as RolAsignableEnTenant;
  if (!email || !["TENANT_ADMIN", "OPERADOR", "LECTURA"].includes(rol)) {
    return { error: "Completa email y rol" };
  }

  try {
    const usuario = await crearUsuarioTenant({ tenantId: sesion.tenantId!, email, rol });
    revalidatePath("/dashboard/usuarios");
    return { passwordTemporal: usuario.passwordTemporal, email: usuario.email };
  } catch {
    return { error: "No se pudo crear el usuario (¿el email ya existe?)" };
  }
}

export interface ResetPasswordState {
  error?: string;
  passwordTemporal?: string;
}

export async function resetearPasswordAction(
  userId: string,
  _prevState: ResetPasswordState,
): Promise<ResetPasswordState> {
  void _prevState; // requerido por la firma de useActionState, no se usa
  const sesion = await exigirTenantAdmin();
  try {
    const passwordTemporal = await resetearPasswordUsuario(userId, sesion.tenantId!);
    revalidatePath("/dashboard/usuarios");
    return { passwordTemporal };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudo resetear la contraseña" };
  }
}

export async function alternarActivoUsuarioAction(userId: string, activo: boolean): Promise<void> {
  const sesion = await exigirTenantAdmin();
  await alternarActivoUsuario(userId, sesion.tenantId!, activo);
  revalidatePath("/dashboard/usuarios");
}
