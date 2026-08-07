"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { cambiarEstadoTenant, asignarPlanATenant } from "@/server/tenants/tenants";
import {
  crearUsuarioTenant,
  resetearPasswordUsuario,
  alternarActivoUsuario,
  type RolAsignableEnTenant,
} from "@/server/tenants/usuarios";
import type { EstadoTenant } from "@/generated/prisma/client";

async function exigirPlatformAdmin() {
  const sesion = await obtenerSesionActual();
  if (sesion?.rol !== "PLATFORM_ADMIN") {
    throw new Error("No autorizado");
  }
}

export async function cambiarEstadoTenantAction(tenantId: string, estado: EstadoTenant): Promise<void> {
  await exigirPlatformAdmin();
  await cambiarEstadoTenant(tenantId, estado);
  revalidatePath("/admin/tenants");
}

export async function asignarPlanAction(tenantId: string, formData: FormData): Promise<void> {
  await exigirPlatformAdmin();
  const planId = String(formData.get("planId") ?? "");
  if (!planId) throw new Error("Selecciona un plan");
  await asignarPlanATenant(tenantId, planId);
  revalidatePath("/admin/tenants");
}

export interface CrearUsuarioState {
  error?: string;
  passwordTemporal?: string;
  email?: string;
}

export async function crearUsuarioTenantAction(
  tenantId: string,
  _prevState: CrearUsuarioState,
  formData: FormData,
): Promise<CrearUsuarioState> {
  await exigirPlatformAdmin();

  const email = String(formData.get("email") ?? "").trim();
  const rol = String(formData.get("rol") ?? "") as RolAsignableEnTenant;
  if (!email || !["TENANT_ADMIN", "OPERADOR", "LECTURA"].includes(rol)) {
    return { error: "Completa email y rol" };
  }

  try {
    const usuario = await crearUsuarioTenant({ tenantId, email, rol });
    revalidatePath("/admin/tenants");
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
  tenantId: string,
  _prevState: ResetPasswordState,
): Promise<ResetPasswordState> {
  void _prevState; // requerido por la firma de useActionState, no se usa
  await exigirPlatformAdmin();
  try {
    const passwordTemporal = await resetearPasswordUsuario(userId, tenantId);
    revalidatePath("/admin/tenants");
    return { passwordTemporal };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudo resetear la contraseña" };
  }
}

export async function alternarActivoUsuarioAction(userId: string, tenantId: string, activo: boolean): Promise<void> {
  await exigirPlatformAdmin();
  await alternarActivoUsuario(userId, tenantId, activo);
  revalidatePath("/admin/tenants");
}
