"use server";

import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { prisma } from "@/server/db/client";
import { crearGuiaRemision } from "@/server/guiasRemision/crearGuiaRemision";
import { firmarGuiaRemision } from "@/server/guiasRemision/firmarGuiaRemision";
import { enviarGuiaRemision } from "@/server/guiasRemision/enviarGuiaRemision";
import { TipoComprobante } from "@/generated/prisma/client";

export interface CrearGuiaRemisionState {
  error?: string;
}

interface ItemFormulario {
  descripcion: string;
  unidadMedida: string;
  cantidad: string;
  codigoProducto?: string;
}

export async function crearGuiaRemisionAction(
  _prevState: CrearGuiaRemisionState,
  formData: FormData,
): Promise<CrearGuiaRemisionState> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return { error: "Sesión inválida" };
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return { error: "No hay un emisor registrado para tu cuenta" };
  }

  const serie = await prisma.serie.findFirst({
    where: { emisorId: emisor.id, tipoComprobante: TipoComprobante.GUIA_REMISION_REMITENTE, activo: true },
  });
  if (!serie) {
    return { error: "El emisor no tiene una serie activa para Guía de Remisión" };
  }

  let items: ItemFormulario[];
  try {
    items = JSON.parse(String(formData.get("itemsJson") ?? "[]"));
  } catch {
    return { error: "Ítems inválidos" };
  }
  if (items.length === 0) {
    return { error: "Agrega al menos un ítem" };
  }

  const modalidadTraslado = String(formData.get("modalidadTraslado"));
  const documentoRelacionadoId = String(formData.get("documentoRelacionadoId") ?? "") || undefined;

  let guiaRemisionId: string;
  try {
    const resultado = await crearGuiaRemision({
      emisorId: emisor.id,
      serie: serie.serie,
      fechaEmision: new Date(),
      destinatario: {
        tipoDoc: String(formData.get("destinatarioTipoDoc")),
        numDoc: String(formData.get("destinatarioNumDoc")),
        razonSocial: String(formData.get("destinatarioRazonSocial")),
      },
      motivoTraslado: String(formData.get("motivoTraslado")),
      motivoTrasladoDescripcion: String(formData.get("motivoTrasladoDescripcion") ?? "") || undefined,
      modalidadTraslado,
      pesoBrutoTotal: Number(formData.get("pesoBrutoTotal")),
      pesoBrutoUnidadMedida: String(formData.get("pesoBrutoUnidadMedida") ?? "KGM"),
      numeroBultos: formData.get("numeroBultos") ? Number(formData.get("numeroBultos")) : undefined,
      fechaInicioTraslado: new Date(String(formData.get("fechaInicioTraslado"))),
      partida: {
        ubigeo: String(formData.get("partidaUbigeo")),
        direccion: String(formData.get("partidaDireccion")),
      },
      llegada: {
        ubigeo: String(formData.get("llegadaUbigeo")),
        direccion: String(formData.get("llegadaDireccion")),
      },
      transportista:
        modalidadTraslado === "01"
          ? {
              tipoDoc: String(formData.get("transportistaTipoDoc")),
              numDoc: String(formData.get("transportistaNumDoc")),
              razonSocial: String(formData.get("transportistaRazonSocial")),
            }
          : undefined,
      vehiculo: modalidadTraslado === "02" ? { placa: String(formData.get("vehiculoPlaca")) } : undefined,
      conductor:
        modalidadTraslado === "02"
          ? {
              tipoDoc: String(formData.get("conductorTipoDoc")),
              numDoc: String(formData.get("conductorNumDoc")),
              nombres: String(formData.get("conductorNombres")),
            }
          : undefined,
      documentoRelacionadoId,
      items: items.map((item) => ({
        descripcion: item.descripcion,
        unidadMedida: item.unidadMedida || "NIU",
        cantidad: Number(item.cantidad),
        codigoProducto: item.codigoProducto || undefined,
      })),
    });
    guiaRemisionId = resultado.id;
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Error al crear la guía" };
  }

  try {
    await firmarGuiaRemision(guiaRemisionId);
    await enviarGuiaRemision(guiaRemisionId);
  } catch {
    redirect(`/dashboard/guias-remision/${guiaRemisionId}`);
  }

  redirect(`/dashboard/guias-remision/${guiaRemisionId}`);
}
