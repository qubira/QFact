"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { prisma } from "@/server/db/client";
import { enviarGuiaRemision } from "@/server/guiasRemision/enviarGuiaRemision";

export async function reenviarGuiaRemisionAction(guiaRemisionId: string): Promise<void> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    throw new Error("Sesión inválida");
  }

  const guia = await prisma.guiaRemision.findUnique({ where: { id: guiaRemisionId }, include: { emisor: true } });
  if (!guia || guia.emisor.tenantId !== sesion.tenantId) {
    throw new Error("No encontrada");
  }

  await enviarGuiaRemision(guiaRemisionId);
  revalidatePath(`/dashboard/guias-remision/${guiaRemisionId}`);
}
