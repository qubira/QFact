"use server";

import { revalidatePath } from "next/cache";
import { sesionPlataforma, SOLO_PLATAFORMA } from "@/lib/auth/plataforma";
import type { EstadoAccion } from "@/lib/estadoAccion";
import { mensajeError } from "@/lib/mensajeError";
import { cambiarEstadoTenant, asignarPlanATenant } from "@/server/tenants/tenants";
import {
  crearUsuarioTenant,
  resetearPasswordUsuario,
  alternarActivoUsuario,
  type RolAsignableEnTenant,
} from "@/server/tenants/usuarios";
import type { EstadoTenant } from "@/generated/prisma/enums";

export async function cambiarEstadoTenantAction(tenantId: string, estado: EstadoTenant): Promise<EstadoAccion> {
  if (!(await sesionPlataforma())) return SOLO_PLATAFORMA;
  try {
    await cambiarEstadoTenant(tenantId, estado);
  } catch (error) {
    return { error: mensajeError(error, "No se pudo cambiar el estado del cliente") };
  }
  revalidatePath("/admin/tenants");
  return {};
}

export async function asignarPlanAction(
  tenantId: string,
  _previo: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  if (!(await sesionPlataforma())) return SOLO_PLATAFORMA;
  const planId = String(formData.get("planId") ?? "");
  if (!planId) return { error: "Elige un plan" };
  try {
    await asignarPlanATenant(tenantId, planId);
  } catch (error) {
    return { error: mensajeError(error, "No se pudo asignar el plan") };
  }
  revalidatePath("/admin/tenants");
  return { ok: "Plan asignado." };
}

export async function crearUsuarioTenantAction(
  tenantId: string,
  _previo: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  if (!(await sesionPlataforma())) return SOLO_PLATAFORMA;

  const email = String(formData.get("email") ?? "").trim();
  const rol = String(formData.get("rol") ?? "") as RolAsignableEnTenant;
  if (!email || !["TENANT_ADMIN", "OPERADOR", "LECTURA"].includes(rol)) {
    return { error: "Completa email y rol" };
  }

  try {
    const usuario = await crearUsuarioTenant({ tenantId, email, rol });
    revalidatePath("/admin/tenants");
    return { secreto: { titulo: `Contraseña temporal de ${usuario.email}`, valor: usuario.passwordTemporal } };
  } catch {
    return { error: "No se pudo crear el usuario. Revisa si ese email ya está registrado." };
  }
}

export async function resetearPasswordAction(userId: string, tenantId: string): Promise<EstadoAccion> {
  if (!(await sesionPlataforma())) return SOLO_PLATAFORMA;
  try {
    const valor = await resetearPasswordUsuario(userId, tenantId);
    revalidatePath("/admin/tenants");
    return { secreto: { titulo: "Nueva contraseña temporal", valor } };
  } catch (error) {
    return { error: mensajeError(error, "No se pudo restablecer la contraseña") };
  }
}

export async function alternarActivoUsuarioAction(
  userId: string,
  tenantId: string,
  activo: boolean,
): Promise<EstadoAccion> {
  if (!(await sesionPlataforma())) return SOLO_PLATAFORMA;
  try {
    await alternarActivoUsuario(userId, tenantId, activo);
  } catch (error) {
    return { error: mensajeError(error, "No se pudo actualizar el usuario") };
  }
  revalidatePath("/admin/tenants");
  return {};
}
