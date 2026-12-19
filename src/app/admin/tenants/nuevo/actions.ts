"use server";

import { ZodError } from "zod";
import { RegimenTributario } from "@/generated/prisma/client";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { altaClienteNuevo } from "@/server/tenants/altaTenant";

export interface AltaClienteState {
  error?: string;
  resultado?: {
    tenantId: string;
    emisorId: string;
    usuarioAdmin: { email: string; passwordTemporal: string };
  };
}

export async function altaClienteAction(_prevState: AltaClienteState, formData: FormData): Promise<AltaClienteState> {
  const sesion = await obtenerSesionActual();
  if (sesion?.rol !== "PLATFORM_ADMIN") {
    return { error: "No autorizado" };
  }

  const regimenRaw = String(formData.get("regimenTributario") ?? "RMT") as RegimenTributario;
  const categoriaRaw = String(formData.get("categoriaNrus") ?? "").trim();
  const coeficienteRaw = String(formData.get("coeficienteRenta") ?? "").trim();

  try {
    const resultado = await altaClienteNuevo({
      nombreComercial: String(formData.get("nombreComercial") ?? "").trim(),
      emailContacto: String(formData.get("emailContacto") ?? "").trim(),
      ruc: String(formData.get("ruc") ?? "").trim(),
      razonSocial: String(formData.get("razonSocial") ?? "").trim(),
      nombreComercialEmisor: String(formData.get("nombreComercialEmisor") ?? "").trim() || undefined,
      ubigeo: String(formData.get("ubigeo") ?? "").trim(),
      direccion: String(formData.get("direccion") ?? "").trim(),
      regimenTributario: regimenRaw,
      categoriaNrus: categoriaRaw ? Number(categoriaRaw) : undefined,
      coeficienteRenta: coeficienteRaw ? Number(coeficienteRaw) : undefined,
      emailUsuarioAdmin: String(formData.get("emailUsuarioAdmin") ?? "").trim(),
    });
    return { resultado };
  } catch (error) {
    if (error instanceof ZodError) {
      return { error: error.issues[0]?.message ?? "Datos inválidos" };
    }
    if (error instanceof Error && error.message.includes("Unique constraint")) {
      return { error: "Ya existe un emisor con ese RUC, o un usuario con ese email" };
    }
    return { error: "No se pudo crear el cliente" };
  }
}
