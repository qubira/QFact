"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { prisma } from "@/server/db/client";
import { enviarGuiaRemision, consultarEstadoGuiaRemision } from "@/server/guiasRemision/enviarGuiaRemision";

async function obtenerGuiaDelTenant(guiaRemisionId: string, tenantId: string) {
  const guia = await prisma.guiaRemision.findUnique({ where: { id: guiaRemisionId }, include: { emisor: true } });
  if (!guia || guia.emisor.tenantId !== tenantId) {
    throw new Error("No encontrada");
  }
  return guia;
}

export async function reenviarGuiaRemisionAction(guiaRemisionId: string): Promise<void> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    throw new Error("Sesión inválida");
  }

  await obtenerGuiaDelTenant(guiaRemisionId, sesion.tenantId);
  await enviarGuiaRemision(guiaRemisionId);
  revalidatePath(`/dashboard/guias-remision/${guiaRemisionId}`);
}

// El envío de GRE es asíncrono (ticket) — si no se resolvió dentro de los
// primeros intentos automáticos, este botón vuelve a consultar el mismo ticket.
export async function consultarEstadoGuiaRemisionAction(guiaRemisionId: string): Promise<void> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    throw new Error("Sesión inválida");
  }

  await obtenerGuiaDelTenant(guiaRemisionId, sesion.tenantId);
  await consultarEstadoGuiaRemision(guiaRemisionId);
  revalidatePath(`/dashboard/guias-remision/${guiaRemisionId}`);
}
