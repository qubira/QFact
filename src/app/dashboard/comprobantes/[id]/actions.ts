"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { prisma } from "@/server/db/client";
import { firmarComprobante } from "@/server/comprobantes/firmarComprobante";
import { enviarComprobante } from "@/server/comprobantes/enviarComprobante";
import { consultarEstadoComunicacionBaja, crearYEnviarComunicacionBaja } from "@/server/comprobantes/bajas";

// Reintenta firmar (si quedó BORRADOR) y/o enviar (si quedó FIRMADO) a SUNAT.
export async function reenviarComprobanteAction(comprobanteId: string): Promise<void> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    throw new Error("Sesión inválida");
  }

  const comprobante = await prisma.comprobante.findUnique({
    where: { id: comprobanteId },
    include: { emisor: true },
  });
  if (!comprobante || comprobante.emisor.tenantId !== sesion.tenantId) {
    throw new Error("No encontrado");
  }

  if (comprobante.estado === "BORRADOR") {
    await firmarComprobante(comprobanteId);
  }
  await enviarComprobante(comprobanteId);
  revalidatePath(`/dashboard/comprobantes/${comprobanteId}`);
}

export interface BajaComprobanteState {
  error?: string;
  ok?: boolean;
}

export async function darDeBajaComprobanteAction(
  comprobanteId: string,
  _prevState: BajaComprobanteState,
  formData: FormData,
): Promise<BajaComprobanteState> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return { error: "Sesión inválida" };
  }

  const comprobante = await prisma.comprobante.findUnique({
    where: { id: comprobanteId },
    include: { emisor: true },
  });
  if (!comprobante || comprobante.emisor.tenantId !== sesion.tenantId) {
    return { error: "Comprobante no encontrado" };
  }

  const motivo = String(formData.get("motivo") ?? "").trim();

  try {
    await crearYEnviarComunicacionBaja({
      emisorId: comprobante.emisorId,
      comprobanteId: comprobante.id,
      motivo,
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudo enviar la comunicación de baja" };
  }

  revalidatePath(`/dashboard/comprobantes/${comprobanteId}`);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/tributos");
  return { ok: true };
}

export async function consultarEstadoBajaAction(bajaId: string, comprobanteId: string): Promise<void> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    throw new Error("Sesión inválida");
  }

  const baja = await prisma.comunicacionBaja.findUnique({
    where: { id: bajaId },
    include: { emisor: true },
  });
  if (!baja || baja.emisor.tenantId !== sesion.tenantId) {
    throw new Error("No encontrado");
  }

  await consultarEstadoComunicacionBaja(bajaId);
  revalidatePath(`/dashboard/comprobantes/${comprobanteId}`);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/tributos");
}
