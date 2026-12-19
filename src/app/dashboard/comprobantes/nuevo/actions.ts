"use server";

import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { prisma } from "@/server/db/client";
import {
  crearComprobante,
  resolverSerieParaComprobante,
  type CrearComprobanteInput,
} from "@/server/comprobantes/crearComprobante";
import { firmarComprobante } from "@/server/comprobantes/firmarComprobante";
import { enviarComprobante } from "@/server/comprobantes/enviarComprobante";
import { EstadoComprobante, TipoComprobante } from "@/generated/prisma/client";
import { REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";

export interface CrearComprobanteState {
  error?: string;
}

interface ItemFormulario {
  descripcion: string;
  unidadMedida: string;
  cantidad: string;
  valorUnitario: string;
  tipoAfectacionIgv: string;
}

interface CuotaFormulario {
  monto: string;
  fechaVencimiento: string;
}

export async function crearComprobanteAction(
  _prevState: CrearComprobanteState,
  formData: FormData,
): Promise<CrearComprobanteState> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return { error: "Sesión inválida" };
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return { error: "No hay un emisor registrado para tu cuenta" };
  }

  const tipoComprobante = String(formData.get("tipoComprobante")) as CrearComprobanteInput["tipoComprobante"];
  const serieSeleccionada = String(formData.get("serie") ?? "").trim() || undefined;
  const moneda = String(formData.get("moneda") ?? "PEN");
  const condicionPago = String(formData.get("condicionPago") ?? "Contado") === "Credito" ? "Credito" : "Contado";
  const clienteTipoDoc = String(formData.get("clienteTipoDoc"));
  const clienteNumDoc = String(formData.get("clienteNumDoc")).trim() || (clienteTipoDoc === "-" ? "-" : "");
  const clienteRazonSocial =
    String(formData.get("clienteRazonSocial")).trim() || (clienteTipoDoc === "-" ? "CLIENTES VARIOS" : "");

  const esNota = tipoComprobante === TipoComprobante.NOTA_CREDITO || tipoComprobante === TipoComprobante.NOTA_DEBITO;
  const documentoReferenciaId = String(formData.get("documentoReferenciaId") ?? "") || undefined;
  const motivoNota = String(formData.get("motivoNota") ?? "") || undefined;

  if (esNota) {
    if (!documentoReferenciaId || !motivoNota) {
      return { error: "Selecciona el comprobante que afecta y el motivo" };
    }
    const referenciado = await prisma.comprobante.findUnique({ where: { id: documentoReferenciaId } });
    if (
      !referenciado ||
      referenciado.emisorId !== emisor.id ||
      (referenciado.estado !== EstadoComprobante.ACEPTADO && referenciado.estado !== EstadoComprobante.OBSERVADO)
    ) {
      return { error: "El comprobante referenciado no es válido" };
    }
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

  let cuotas: CuotaFormulario[] | undefined;
  if (condicionPago === "Credito") {
    try {
      const parsed = JSON.parse(String(formData.get("cuotasJson") ?? "[]")) as CuotaFormulario[];
      cuotas = parsed.filter((c) => c.monto && c.fechaVencimiento);
    } catch {
      return { error: "Cuotas de crédito inválidas" };
    }
  }

  const serie = await resolverSerieParaComprobante(
    emisor.id,
    tipoComprobante,
    documentoReferenciaId,
    serieSeleccionada,
  );
  if (!serie) {
    return {
      error: `El emisor no tiene una serie activa compatible para ${tipoComprobante}. Revisa la sección Emisor › Series.`,
    };
  }

  const afectacionDefecto = REGIMENES_TRIBUTARIOS[emisor.regimenTributario].afectacionIgvDefecto;

  let comprobanteId: string;
  try {
    const resultado = await crearComprobante({
      emisorId: emisor.id,
      tipoComprobante,
      serie: serie.serie,
      fechaEmision: new Date(),
      moneda,
      condicionPago: esNota ? "Contado" : condicionPago,
      cuotas: esNota ? undefined : cuotas,
      cliente: { tipoDoc: clienteTipoDoc, numDoc: clienteNumDoc, razonSocial: clienteRazonSocial },
      items: items.map((item) => ({
        descripcion: item.descripcion,
        unidadMedida: item.unidadMedida || "ZZ",
        cantidad: Number(item.cantidad),
        valorUnitario: Number(item.valorUnitario),
        tipoAfectacionIgv: item.tipoAfectacionIgv || afectacionDefecto,
      })),
      documentoReferenciaId,
      motivoNota,
    });
    comprobanteId = resultado.comprobante.id;
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Error al crear el comprobante" };
  }

  try {
    await firmarComprobante(comprobanteId);
    await enviarComprobante(comprobanteId);
  } catch {
    redirect(`/dashboard/comprobantes/${comprobanteId}`);
  }

  redirect(`/dashboard/comprobantes/${comprobanteId}`);
}
