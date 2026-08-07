"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorPrincipal } from "@/server/tenants/emisores";
import { registrarCertificado } from "@/server/tenants/certificados";

export interface SubirCertificadoState {
  error?: string;
  ok?: boolean;
}

export async function subirCertificadoAction(
  _prevState: SubirCertificadoState,
  formData: FormData,
): Promise<SubirCertificadoState> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return { error: "Sesión inválida" };
  }

  const emisor = await obtenerEmisorPrincipal(sesion.tenantId);
  if (!emisor) {
    return { error: "No hay un emisor registrado para tu cuenta" };
  }

  const archivo = formData.get("pfx");
  if (!(archivo instanceof File) || archivo.size === 0) {
    return { error: "Selecciona un archivo .pfx" };
  }

  const password = String(formData.get("password") ?? "");
  const entidadCertificadora = String(formData.get("entidadCertificadora") ?? "").trim();
  const fechaEmisionTexto = String(formData.get("fechaEmision") ?? "");
  const fechaVencimientoTexto = String(formData.get("fechaVencimiento") ?? "");

  if (!password || !entidadCertificadora || !fechaEmisionTexto || !fechaVencimientoTexto) {
    return { error: "Completa todos los campos" };
  }

  try {
    const buffer = Buffer.from(await archivo.arrayBuffer());
    await registrarCertificado({
      emisorId: emisor.id,
      pfx: buffer,
      password,
      entidadCertificadora,
      fechaEmision: new Date(fechaEmisionTexto),
      fechaVencimiento: new Date(fechaVencimientoTexto),
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Error al registrar el certificado" };
  }

  revalidatePath("/dashboard/emisor");
  return { ok: true };
}
