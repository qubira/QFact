"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { registrarCertificado } from "@/server/tenants/certificados";
import {
  actualizarDatosEmisor,
  alternarSerieActiva,
  crearSerie,
  registrarCredencialApiGre,
  registrarCredencialSol,
} from "@/server/tenants/emisores";
import { RegimenTributario, TipoComprobante } from "@/generated/prisma/client";

export interface ActualizarEmisorState {
  error?: string;
  ok?: boolean;
}

export async function actualizarDatosEmisorAction(
  _prevState: ActualizarEmisorState,
  formData: FormData,
): Promise<ActualizarEmisorState> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return { error: "Sesión inválida" };
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return { error: "No hay un emisor registrado para tu cuenta" };
  }

  const razonSocial = String(formData.get("razonSocial") ?? "").trim();
  const nombreComercial = String(formData.get("nombreComercial") ?? "").trim() || null;
  const ubigeo = String(formData.get("ubigeo") ?? "").trim();
  const direccion = String(formData.get("direccion") ?? "").trim();
  const regimenTributario = String(formData.get("regimenTributario") ?? "") as RegimenTributario;
  const categoriaNrusRaw = String(formData.get("categoriaNrus") ?? "").trim();
  const coeficienteRentaRaw = String(formData.get("coeficienteRenta") ?? "").trim();

  if (!razonSocial || !ubigeo || !direccion || !Object.values(RegimenTributario).includes(regimenTributario)) {
    return { error: "Completa razón social, ubigeo, dirección y régimen tributario." };
  }

  const categoriaNrus = categoriaNrusRaw ? Number(categoriaNrusRaw) : null;
  const coeficienteRenta = coeficienteRentaRaw ? Number(coeficienteRentaRaw) : null;

  if (coeficienteRenta !== null && (Number.isNaN(coeficienteRenta) || coeficienteRenta < 0 || coeficienteRenta > 1)) {
    return { error: "El coeficiente de renta debe estar entre 0 y 1 (ej. 0.0150)." };
  }

  try {
    await actualizarDatosEmisor(
      emisor.id,
      {
        razonSocial,
        nombreComercial,
        ubigeo,
        direccion,
        regimenTributario,
        categoriaNrus,
        coeficienteRenta,
      },
      sesion.email,
    );
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudieron actualizar los datos del emisor" };
  }

  revalidatePath("/dashboard/emisor");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/tributos");
  revalidatePath("/dashboard/comprobantes/nuevo");
  return { ok: true };
}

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
      error:
        error instanceof Error && error.message.includes("Unique constraint")
          ? "Ya existe esa serie para ese tipo de comprobante"
          : error instanceof Error
            ? error.message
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
