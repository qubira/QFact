"use server";

import { revalidatePath } from "next/cache";
import { autorizarEscritura } from "@/lib/auth/permisos";
import type { EstadoAccion } from "@/lib/estadoAccion";
import { mensajeError } from "@/lib/mensajeError";
import { prisma } from "@/server/db/client";
import { emitirComprobante } from "@/server/comprobantes/emitirComprobante";
import { consultarEstadoComunicacionBaja, crearYEnviarComunicacionBaja } from "@/server/comprobantes/bajas";

async function comprobanteDelTenant(id: string, tenantId: string) {
  return prisma.comprobante.findFirst({ where: { id, emisor: { tenantId } } });
}

// Reintenta firmar (si quedó BORRADOR) y/o enviar (si quedó FIRMADO) a SUNAT.
export async function reenviarComprobanteAction(comprobanteId: string): Promise<EstadoAccion> {
  const { error, sesion } = await autorizarEscritura();
  if (!sesion) return { error };
  if (!(await comprobanteDelTenant(comprobanteId, sesion.tenantId))) {
    return { error: "Comprobante no encontrado" };
  }

  try {
    await emitirComprobante(comprobanteId);
    return {};
  } catch (causa) {
    return { error: mensajeError(causa, "No se pudo enviar el comprobante a SUNAT.") };
  } finally {
    revalidatePath("/dashboard", "layout");
  }
}

export async function darDeBajaComprobanteAction(
  comprobanteId: string,
  _previo: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const { error, sesion } = await autorizarEscritura();
  if (!sesion) return { error };
  const comprobante = await comprobanteDelTenant(comprobanteId, sesion.tenantId);
  if (!comprobante) {
    return { error: "Comprobante no encontrado" };
  }

  try {
    await crearYEnviarComunicacionBaja({
      emisorId: comprobante.emisorId,
      comprobanteId,
      motivo: String(formData.get("motivo") ?? "").trim(),
    });
    return { ok: "Comunicación de baja enviada a SUNAT." };
  } catch (causa) {
    return { error: mensajeError(causa, "No se pudo enviar la comunicación de baja.") };
  } finally {
    revalidatePath("/dashboard", "layout");
  }
}

export async function consultarEstadoBajaAction(bajaId: string): Promise<EstadoAccion> {
  const { error, sesion } = await autorizarEscritura();
  if (!sesion) return { error };
  const baja = await prisma.comunicacionBaja.findFirst({
    where: { id: bajaId, emisor: { tenantId: sesion.tenantId } },
  });
  if (!baja) {
    return { error: "Comunicación de baja no encontrada" };
  }

  try {
    const actual = await consultarEstadoComunicacionBaja(bajaId);
    revalidatePath("/dashboard", "layout");
    return actual.estado === "ENVIADO"
      ? { ok: "SUNAT todavía la está procesando. Vuelve a consultar en unos minutos." }
      : {};
  } catch (causa) {
    return { error: mensajeError(causa, "No se pudo consultar el estado en SUNAT.") };
  }
}
