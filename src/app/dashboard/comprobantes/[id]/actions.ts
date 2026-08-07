"use server";

import { revalidatePath } from "next/cache";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { prisma } from "@/server/db/client";
import { enviarComprobante } from "@/server/comprobantes/enviarComprobante";

// Reintenta el envío de un comprobante que quedó FIRMADO sin llegar a
// ENVIADO/ACEPTADO/RECHAZADO — típicamente por un corte de red hacia SUNAT,
// no por un rechazo (eso ya dejó al comprobante en RECHAZADO).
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

  await enviarComprobante(comprobanteId);
  revalidatePath(`/dashboard/comprobantes/${comprobanteId}`);
}
