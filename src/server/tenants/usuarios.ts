import { randomBytes } from "node:crypto";
import { prisma } from "@/server/db/client";
import { hashPassword } from "@/lib/auth/password";
import { RolUsuario } from "@/generated/prisma/client";

// Roles que un TENANT_ADMIN (o un PLATFORM_ADMIN gestionando un tenant)
// puede asignar a un usuario de ese tenant. PLATFORM_ADMIN queda deliberadamente
// afuera — un usuario de plataforma no se crea desde este flujo.
export type RolAsignableEnTenant = Extract<RolUsuario, "TENANT_ADMIN" | "OPERADOR" | "LECTURA">;

// Legible y suficientemente largo para un uso único de "cámbiala ahora" — no
// está pensado para durar. Exportado porque también lo usa altaTenant.ts al
// crear el primer TENANT_ADMIN de un cliente nuevo.
export function generarPasswordTemporal(): string {
  return randomBytes(9).toString("base64url");
}

export async function listarUsuariosDeTenant(tenantId: string) {
  return prisma.user.findMany({
    where: { tenantId },
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true, rol: true, activo: true, debeCambiarPassword: true, createdAt: true },
  });
}

export interface CrearUsuarioTenantInput {
  tenantId: string;
  email: string;
  rol: RolAsignableEnTenant;
}

export interface UsuarioConPasswordTemporal {
  id: string;
  email: string;
  passwordTemporal: string;
}

export async function crearUsuarioTenant(input: CrearUsuarioTenantInput): Promise<UsuarioConPasswordTemporal> {
  const passwordTemporal = generarPasswordTemporal();

  const usuario = await prisma.user.create({
    data: {
      tenantId: input.tenantId,
      email: input.email.toLowerCase(),
      passwordHash: hashPassword(passwordTemporal),
      rol: input.rol,
      debeCambiarPassword: true,
    },
  });

  return { id: usuario.id, email: usuario.email, passwordTemporal };
}

// Scoped por tenantId: nunca resetear la contraseña de un usuario de otro
// tenant por más que alguien adivine un id.
export async function resetearPasswordUsuario(userId: string, tenantId: string): Promise<string> {
  const passwordTemporal = generarPasswordTemporal();

  const { count } = await prisma.user.updateMany({
    where: { id: userId, tenantId },
    data: { passwordHash: hashPassword(passwordTemporal), debeCambiarPassword: true },
  });
  if (count === 0) {
    throw new Error("Usuario no encontrado en este tenant");
  }

  return passwordTemporal;
}

export async function alternarActivoUsuario(userId: string, tenantId: string, activo: boolean) {
  const { count } = await prisma.user.updateMany({ where: { id: userId, tenantId }, data: { activo } });
  if (count === 0) {
    throw new Error("Usuario no encontrado en este tenant");
  }
}
