"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { prisma } from "@/server/db/client";
import { COOKIE_EMISOR } from "@/lib/auth/emisorActual";

export async function seleccionarEmisorAction(formData: FormData): Promise<void> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    throw new Error("Sesión inválida");
  }

  const emisorId = String(formData.get("emisorId") ?? "");
  const emisor = await prisma.emisor.findFirst({ where: { id: emisorId, tenantId: sesion.tenantId } });
  if (!emisor) {
    throw new Error("Emisor no encontrado para este tenant");
  }

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_EMISOR, emisor.id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  revalidatePath("/dashboard", "layout");
}
