"use server";

import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { RegimenTributario } from "@/generated/prisma/client";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { agregarEmisor } from "@/server/tenants/altaTenant";

export interface AgregarEmisorState {
  error?: string;
}

export async function agregarEmisorAction(
  tenantId: string,
  _prevState: AgregarEmisorState,
  formData: FormData,
): Promise<AgregarEmisorState> {
  const sesion = await obtenerSesionActual();
  if (sesion?.rol !== "PLATFORM_ADMIN") {
    return { error: "No autorizado" };
  }

  const regimenRaw = String(formData.get("regimenTributario") ?? "RMT") as RegimenTributario;
  const categoriaRaw = String(formData.get("categoriaNrus") ?? "").trim();

  try {
    await agregarEmisor(tenantId, {
      ruc: String(formData.get("ruc") ?? "").trim(),
      razonSocial: String(formData.get("razonSocial") ?? "").trim(),
      nombreComercialEmisor: String(formData.get("nombreComercialEmisor") ?? "").trim() || undefined,
      ubigeo: String(formData.get("ubigeo") ?? "").trim(),
      direccion: String(formData.get("direccion") ?? "").trim(),
      regimenTributario: regimenRaw,
      categoriaNrus: categoriaRaw ? Number(categoriaRaw) : undefined,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return { error: error.issues[0]?.message ?? "Datos inválidos" };
    }
    if (error instanceof Error && error.message.includes("Unique constraint")) {
      return { error: "Ya existe un emisor con ese RUC" };
    }
    return { error: "No se pudo agregar el emisor" };
  }

  redirect("/admin/tenants");
}
