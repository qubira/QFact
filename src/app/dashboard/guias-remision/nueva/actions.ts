"use server";

import { redirect } from "next/navigation";
import { autorizarEmisor } from "@/lib/auth/permisos";
import type { EstadoAccion } from "@/lib/estadoAccion";
import { fechaPeruDesdeIso } from "@/lib/fechaPeru";
import { mensajeError } from "@/lib/mensajeError";
import { prisma } from "@/server/db/client";
import { crearGuiaRemision } from "@/server/guiasRemision/crearGuiaRemision";
import { emitirGuiaRemision } from "@/server/guiasRemision/emitirGuiaRemision";
import { TipoComprobante } from "@/generated/prisma/client";

interface ItemFormulario {
  descripcion: string;
  unidadMedida: string;
  cantidad: string;
  codigoProducto?: string;
}

export async function crearGuiaRemisionAction(
  _prevState: EstadoAccion,
  formData: FormData,
): Promise<EstadoAccion> {
  const { error: rechazo, emisor } = await autorizarEmisor();
  if (!emisor) return { error: rechazo };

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
      fechaInicioTraslado: fechaPeruDesdeIso(String(formData.get("fechaInicioTraslado"))),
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
    return { error: mensajeError(error, "No se pudo crear la guía") };
  }

  try {
    await emitirGuiaRemision(guiaRemisionId);
  } catch {
    // El motivo quedó en la bitácora: el detalle de la guía lo muestra.
  }

  redirect(`/dashboard/guias-remision/${guiaRemisionId}`);
}
