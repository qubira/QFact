"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import type { EstadoAccion } from "@/lib/estadoAccion";
import { mensajeError } from "@/lib/mensajeError";
import {
  crearUsuarioTenant,
  resetearPasswordUsuario,
  alternarActivoUsuario,
  type RolAsignableEnTenant,
} from "@/server/tenants/usuarios";

const SIN_PERMISO = { error: "Solo un administrador de la cuenta puede gestionar usuarios." };

// Todas las acciones de aquí abajo usan el tenantId de la sesión, nunca uno que
// venga del cliente — un TENANT_ADMIN solo puede gestionar su propio tenant.
async function adminActual() {
  const sesion = await obtenerSesionActual();
  return sesion?.rol === "TENANT_ADMIN" && sesion.tenantId
    ? { userId: sesion.userId, tenantId: sesion.tenantId }
    : null;
}

export async function crearUsuarioAction(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const admin = await adminActual();
  if (!admin) return SIN_PERMISO;

  const email = String(formData.get("email") ?? "").trim();
  const rol = String(formData.get("rol") ?? "") as RolAsignableEnTenant;
  if (!email || !["TENANT_ADMIN", "OPERADOR", "LECTURA"].includes(rol)) {
    return { error: "Completa email y rol" };
  }

  try {
    const usuario = await crearUsuarioTenant({ tenantId: admin.tenantId, email, rol });
    revalidatePath("/dashboard/usuarios");
    return { secreto: { titulo: `Contraseña temporal de ${usuario.email}`, valor: usuario.passwordTemporal } };
  } catch {
    return { error: "No se pudo crear el usuario. Revisa si ese email ya está registrado." };
  }
}

export async function resetearPasswordAction(userId: string): Promise<EstadoAccion> {
  const admin = await adminActual();
  if (!admin) return SIN_PERMISO;
  try {
    const valor = await resetearPasswordUsuario(userId, admin.tenantId);
    revalidatePath("/dashboard/usuarios");
    return { secreto: { titulo: "Nueva contraseña temporal", valor } };
  } catch (error) {
    return { error: mensajeError(error, "No se pudo restablecer la contraseña") };
  }
}

export async function alternarActivoUsuarioAction(userId: string, activo: boolean): Promise<EstadoAccion> {
  const admin = await adminActual();
  if (!admin) return SIN_PERMISO;
  // Evita que el único administrador se deje fuera de su propia cuenta.
  if (userId === admin.userId) {
    return { error: "No puedes desactivar tu propio usuario." };
  }
  try {
    await alternarActivoUsuario(userId, admin.tenantId, activo);
  } catch (error) {
    return { error: mensajeError(error, "No se pudo actualizar el usuario") };
  }
  revalidatePath("/dashboard/usuarios");
  return {};
}
