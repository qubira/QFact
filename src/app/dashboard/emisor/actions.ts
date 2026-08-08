"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { registrarCertificado } from "@/server/tenants/certificados";
import { registrarCredencialSol, registrarCredencialApiGre, crearSerie, alternarSerieActiva } from "@/server/tenants/emisores";
import { TipoComprobante } from "@/generated/prisma/client";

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

  const emisor = await obtenerEmisorActual(sesion.tenantId);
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

export interface RegistrarCredencialSolState {
  error?: string;
  ok?: boolean;
}

export async function registrarCredencialSolAction(
  _prevState: RegistrarCredencialSolState,
  formData: FormData,
): Promise<RegistrarCredencialSolState> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return { error: "Sesión inválida" };
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return { error: "No hay un emisor registrado para tu cuenta" };
  }

  const usuarioSol = String(formData.get("usuarioSol") ?? "").trim();
  const claveSol = String(formData.get("claveSol") ?? "");

  if (!usuarioSol || !claveSol) {
    return { error: "Completa usuario y clave SOL" };
  }

  await registrarCredencialSol(emisor.id, usuarioSol, claveSol);

  revalidatePath("/dashboard/emisor");
  return { ok: true };
}

export interface CrearSerieState {
  error?: string;
  ok?: boolean;
}

export async function crearSerieAction(_prevState: CrearSerieState, formData: FormData): Promise<CrearSerieState> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return { error: "Sesión inválida" };
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return { error: "No hay un emisor registrado para tu cuenta" };
  }

  const tipoComprobante = String(formData.get("tipoComprobante") ?? "") as TipoComprobante;
  const serie = String(formData.get("serie") ?? "").trim().toUpperCase();

  if (!Object.values(TipoComprobante).includes(tipoComprobante) || !serie) {
    return { error: "Completa el tipo de comprobante y la serie" };
  }

  try {
    await crearSerie(emisor.id, tipoComprobante, serie);
  } catch (error) {
    return {
      error: error instanceof Error && error.message.includes("Unique constraint")
        ? "Ya existe esa serie para ese tipo de comprobante"
        : "No se pudo crear la serie",
    };
  }

  revalidatePath("/dashboard/emisor");
  return { ok: true };
}

export async function alternarSerieActivaAction(id: string, activo: boolean): Promise<void> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    throw new Error("Sesión inválida");
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    throw new Error("No hay un emisor registrado para tu cuenta");
  }

  await alternarSerieActiva(id, emisor.id, activo);
  revalidatePath("/dashboard/emisor");
}

export interface RegistrarCredencialApiGreState {
  error?: string;
  ok?: boolean;
}

export async function registrarCredencialApiGreAction(
  _prevState: RegistrarCredencialApiGreState,
  formData: FormData,
): Promise<RegistrarCredencialApiGreState> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return { error: "Sesión inválida" };
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return { error: "No hay un emisor registrado para tu cuenta" };
  }

  const clientId = String(formData.get("clientId") ?? "").trim();
  const clientSecret = String(formData.get("clientSecret") ?? "");

  if (!clientId || !clientSecret) {
    return { error: "Completa client_id y client_secret" };
  }

  try {
    await registrarCredencialApiGre(emisor.id, clientId, clientSecret);
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "No se pudo guardar — primero hay que cargar las credenciales SOL (usuario/clave)",
    };
  }

  revalidatePath("/dashboard/emisor");
  return { ok: true };
}
