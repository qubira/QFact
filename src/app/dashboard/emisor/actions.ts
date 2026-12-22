"use server";

import { revalidatePath } from "next/cache";
import { autorizarEmisor } from "@/lib/auth/permisos";
import type { EstadoAccion } from "@/lib/estadoAccion";
import { mensajeError } from "@/lib/mensajeError";
import { registrarCertificado } from "@/server/tenants/certificados";
import {
  actualizarDatosEmisor,
  alternarSerieActiva,
  crearSerie,
  registrarCredencialApiGre,
  registrarCredencialSol,
} from "@/server/tenants/emisores";
import { RegimenTributario, TipoComprobante } from "@/generated/prisma/client";

export async function actualizarDatosEmisorAction(
  _previo: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const { error: rechazo, sesion, emisor } = await autorizarEmisor();
  if (!emisor) return { error: rechazo };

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
    return { error: mensajeError(error, "No se pudieron actualizar los datos del emisor") };
  }

  revalidatePath("/dashboard/emisor");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/tributos");
  revalidatePath("/dashboard/comprobantes/nuevo");
  return { ok: "Datos guardados." };
}

export async function subirCertificadoAction(
  _previo: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const { error: rechazo, emisor } = await autorizarEmisor();
  if (!emisor) return { error: rechazo };

  const archivo = formData.get("pfx");
  if (!(archivo instanceof File) || archivo.size === 0) {
    return { error: "Selecciona un archivo .pfx" };
  }

  const password = String(formData.get("password") ?? "");
  if (!password) {
    return { error: "Escribe la contraseña del certificado" };
  }

  try {
    const buffer = Buffer.from(await archivo.arrayBuffer());
    await registrarCertificado({
      emisorId: emisor.id,
      pfx: buffer,
      password,
    });
  } catch (error) {
    return { error: mensajeError(error, "No se pudo leer el certificado. Revisa el archivo y la contraseña.") };
  }

  revalidatePath("/dashboard/emisor");
  return { ok: "Certificado cargado." };
}

export async function registrarCredencialSolAction(
  _previo: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const { error: rechazo, emisor } = await autorizarEmisor();
  if (!emisor) return { error: rechazo };

  const usuarioSol = String(formData.get("usuarioSol") ?? "").trim();
  const claveSol = String(formData.get("claveSol") ?? "");

  if (!usuarioSol || !claveSol) {
    return { error: "Completa usuario y clave SOL" };
  }

  await registrarCredencialSol(emisor.id, usuarioSol, claveSol);

  revalidatePath("/dashboard/emisor");
  return { ok: "Credenciales SOL guardadas." };
}

export async function crearSerieAction(_previo: EstadoAccion, formData: FormData): Promise<EstadoAccion> {
  const { error: rechazo, emisor } = await autorizarEmisor();
  if (!emisor) return { error: rechazo };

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
          : mensajeError(error, "No se pudo crear la serie"),
    };
  }

  revalidatePath("/dashboard/emisor");
  return { ok: "Serie creada." };
}

export async function alternarSerieActivaAction(id: string, activo: boolean): Promise<EstadoAccion> {
  const { error: rechazo, emisor } = await autorizarEmisor();
  if (!emisor) return { error: rechazo };

  try {
    await alternarSerieActiva(id, emisor.id, activo);
  } catch (error) {
    return { error: mensajeError(error, "No se pudo actualizar la serie") };
  }
  revalidatePath("/dashboard/emisor");
  return {};
}

export async function registrarCredencialApiGreAction(
  _previo: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const { error: rechazo, emisor } = await autorizarEmisor();
  if (!emisor) return { error: rechazo };

  const clientId = String(formData.get("clientId") ?? "").trim();
  const clientSecret = String(formData.get("clientSecret") ?? "");

  if (!clientId || !clientSecret) {
    return { error: "Completa client_id y client_secret" };
  }

  try {
    await registrarCredencialApiGre(emisor.id, clientId, clientSecret);
  } catch (error) {
    return { error: mensajeError(error, "No se pudieron guardar las credenciales") };
  }

  revalidatePath("/dashboard/emisor");
  return { ok: "Credenciales de API guardadas." };
}
