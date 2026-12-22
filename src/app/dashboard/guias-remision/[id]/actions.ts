"use server";

import { revalidatePath } from "next/cache";
import { autorizarEscritura } from "@/lib/auth/permisos";
import type { EstadoAccion } from "@/lib/estadoAccion";
import { mensajeError } from "@/lib/mensajeError";
import { prisma } from "@/server/db/client";
import { emitirGuiaRemision } from "@/server/guiasRemision/emitirGuiaRemision";
import { consultarEstadoGuiaRemision } from "@/server/guiasRemision/enviarGuiaRemision";

async function autorizarGuia(id: string): Promise<EstadoAccion | null> {
  const { error, sesion } = await autorizarEscritura();
  if (!sesion) return { error };
  const guia = await prisma.guiaRemision.findFirst({ where: { id, emisor: { tenantId: sesion.tenantId } } });
  return guia ? null : { error: "Guía no encontrada" };
}

export async function reenviarGuiaRemisionAction(guiaRemisionId: string): Promise<EstadoAccion> {
  const rechazo = await autorizarGuia(guiaRemisionId);
  if (rechazo) return rechazo;

  try {
    await emitirGuiaRemision(guiaRemisionId);
    return {};
  } catch (causa) {
    return { error: mensajeError(causa, "No se pudo enviar la guía a SUNAT.") };
  } finally {
    revalidatePath("/dashboard", "layout");
  }
}

// El envío de GRE es asíncrono (ticket) — si no se resolvió dentro de los
// primeros intentos automáticos, este botón vuelve a consultar el mismo ticket.
export async function consultarEstadoGuiaRemisionAction(guiaRemisionId: string): Promise<EstadoAccion> {
  const rechazo = await autorizarGuia(guiaRemisionId);
  if (rechazo) return rechazo;

  try {
    const guia = await consultarEstadoGuiaRemision(guiaRemisionId);
    revalidatePath("/dashboard", "layout");
    return guia.estado === "ENVIADO"
      ? { ok: "SUNAT todavía la está procesando. Vuelve a consultar en unos minutos." }
      : {};
  } catch (causa) {
    return { error: mensajeError(causa, "No se pudo consultar el estado en SUNAT.") };
  }
}
