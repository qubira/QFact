import { formatearFechaPeru } from "@/lib/fechaPeru";
import { documentoIdentidad } from "@/lib/etiquetas";
import { fechaIsoCorta, monto } from "@/lib/formato";
import { RegimenTributario, TipoComprobante } from "@/generated/prisma/client";
import type { ComprobanteXmlInput } from "@/server/sunat/ubl";
import { montoEnLetras } from "@/server/sunat/ubl/montoEnLetras";
import { formatearPrecioUnitario, idDocumento } from "@/server/sunat/ubl/comun";
import { desglosarItemsPorAfectacion } from "@/server/comprobantes/calculos";
import { REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";
import { Lienzo } from "./lienzo";
import { construirContenidoQr } from "./qrContent";

const NOMBRE_DOCUMENTO: Record<ComprobanteXmlInput["tipoComprobante"], string> = {
  [TipoComprobante.FACTURA]: "FACTURA ELECTRÓNICA",
  [TipoComprobante.BOLETA]: "BOLETA DE VENTA ELECTRÓNICA",
  [TipoComprobante.NOTA_CREDITO]: "NOTA DE CRÉDITO ELECTRÓNICA",
  [TipoComprobante.NOTA_DEBITO]: "NOTA DE DÉBITO ELECTRÓNICA",
};

// Representación impresa (A4) de un comprobante electrónico SUNAT.
export async function generarPdfComprobante(data: ComprobanteXmlInput, hashDigest: string): Promise<Buffer> {
  const { emisor, cliente, moneda } = data;
  const desglose = desglosarItemsPorAfectacion(data.items);
  const esNrus = emisor.regimenTributario === RegimenTributario.NRUS;
  const esVenta =
    data.tipoComprobante === TipoComprobante.FACTURA || data.tipoComprobante === TipoComprobante.BOLETA;
  const importe = (valor: string | number) => monto(valor, moneda);

  const hoja = new Lienzo();
  hoja.encabezado(
    emisor,
    NOMBRE_DOCUMENTO[data.tipoComprobante],
    `${data.serie}-${data.correlativo}`,
    emisor.regimenTributario ? [`Régimen: ${REGIMENES_TRIBUTARIOS[emisor.regimenTributario].nombreCorto}`] : [],
  );

  hoja.datos([
    ["Cliente", cliente.razonSocial],
    ["Documento", documentoIdentidad(cliente.tipoDoc, cliente.numDoc)],
    ["Fecha de emisión", fechaIsoCorta(formatearFechaPeru(data.fechaEmision))],
    ["Moneda", moneda === "USD" ? "Dólares americanos (USD)" : "Soles (PEN)"],
    esVenta ? ["Forma de pago", data.condicionPago === "Credito" ? "Crédito" : "Contado"] : null,
    data.documentoReferencia
      ? ["Documento que afecta", idDocumento(data.documentoReferencia.serie, data.documentoReferencia.correlativo)]
      : null,
    data.documentoReferencia ? ["Motivo", data.motivoDescripcion ?? data.motivoCodigo ?? ""] : null,
  ]);
  hoja.espacio(4);

  hoja.tabla(
    [
      { titulo: "Descripción", ancho: hoja.ancho - 225 },
      { titulo: "Cant.", ancho: 50, derecha: true },
      { titulo: "Unid.", ancho: 40 },
      { titulo: "V. unit.", ancho: 65, derecha: true },
      { titulo: "Importe", ancho: 70, derecha: true },
    ],
    data.items.map((item) => [
      item.descripcion,
      String(Number(item.cantidad)),
      item.unidadMedida,
      formatearPrecioUnitario(item.valorUnitario),
      Number(item.valorVenta).toFixed(2),
    ]),
  );

  const filas: Array<[string, string]> = [];
  if (esNrus) {
    filas.push(["Subtotal", importe(data.subtotal)]);
  } else {
    const sinOperaciones = Object.values(desglose).every((valor) => valor === 0);
    if (desglose.opGravadas > 0 || sinOperaciones) filas.push(["Op. gravada", importe(desglose.opGravadas)]);
    if (desglose.opExoneradas > 0) filas.push(["Op. exonerada", importe(desglose.opExoneradas)]);
    if (desglose.opInafectas > 0) filas.push(["Op. inafecta", importe(desglose.opInafectas)]);
    if (desglose.opExportacion > 0) filas.push(["Op. exportación", importe(desglose.opExportacion)]);
  }
  if (desglose.opGratuitas > 0) filas.push(["Op. gratuita (ref.)", importe(desglose.opGratuitas)]);
  if (!esNrus) filas.push(["IGV 18%", importe(data.igv)]);
  filas.push(["Importe total", importe(data.total)]);
  hoja.totales(filas);

  hoja.parrafo(`SON: ${montoEnLetras(Number(data.total), moneda)}`);
  if (esNrus) hoja.parrafo("Operación sujeta al Nuevo RUS. Sin derecho a crédito fiscal.", true);

  if (data.condicionPago === "Credito" && data.cuotas?.length) {
    hoja.espacio(6);
    hoja.parrafo("Cronograma de cuotas", true);
    data.cuotas.forEach((cuota, i) => {
      hoja.parrafo(`Cuota ${i + 1}: ${importe(cuota.monto)}, vence el ${fechaIsoCorta(cuota.fechaVencimiento)}`);
    });
  }

  return hoja.terminar(
    construirContenidoQr(data, hashDigest),
    "Representación impresa de un comprobante de pago electrónico.",
    hashDigest,
  );
}
