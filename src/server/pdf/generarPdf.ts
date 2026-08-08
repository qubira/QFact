import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { TipoComprobante } from "@/generated/prisma/client";
import type { ComprobanteXmlInput } from "@/server/sunat/ubl";
import { montoEnLetras } from "@/server/sunat/ubl/montoEnLetras";
import { idDocumento } from "@/server/sunat/ubl/comun";
import { construirContenidoQr } from "./qrContent";

// Record<ComprobanteXmlInput["tipoComprobante"], ...> (no el TipoComprobante
// de Prisma completo) — este PDF es solo para comprobantes de pago; la Guía
// de Remisión tiene su propio módulo, ver server/pdf/generarPdfGuiaRemision.ts.
const NOMBRE_DOCUMENTO: Record<ComprobanteXmlInput["tipoComprobante"], string> = {
  [TipoComprobante.FACTURA]: "FACTURA ELECTRÓNICA",
  [TipoComprobante.BOLETA]: "BOLETA DE VENTA ELECTRÓNICA",
  [TipoComprobante.NOTA_CREDITO]: "NOTA DE CRÉDITO ELECTRÓNICA",
  [TipoComprobante.NOTA_DEBITO]: "NOTA DE DÉBITO ELECTRÓNICA",
};

function formatearMonto(valor: string): string {
  return Number(valor).toFixed(2);
}

// Representación impresa (A4) de un comprobante ya aceptado por SUNAT.
// No depende de Prisma — recibe el mismo DTO que el módulo UBL, más el
// hashDigest de la firma (para el QR).
export async function generarPdfComprobante(data: ComprobanteXmlInput, hashDigest: string): Promise<Buffer> {
  const qrPng = await QRCode.toBuffer(construirContenidoQr(data, hashDigest), {
    type: "png",
    width: 140,
    margin: 0,
  });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const anchoUtil = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const xIzq = doc.page.margins.left;

    // --- Encabezado: emisor a la izquierda, caja del documento a la derecha ---
    const anchoCaja = 200;
    const xCaja = xIzq + anchoUtil - anchoCaja;

    doc.fontSize(13).font("Helvetica-Bold").text(data.emisor.razonSocial, xIzq, 40, { width: anchoUtil - anchoCaja - 20 });
    doc
      .fontSize(9)
      .font("Helvetica")
      .text(data.emisor.nombreComercial ?? "", xIzq, doc.y + 2, { width: anchoUtil - anchoCaja - 20 })
      .text(`RUC: ${data.emisor.ruc}`, xIzq, doc.y + 2)
      .text(data.emisor.direccion, xIzq, doc.y + 2, { width: anchoUtil - anchoCaja - 20 });

    doc.rect(xCaja, 40, anchoCaja, 70).stroke();
    doc
      .fontSize(11)
      .font("Helvetica-Bold")
      .text(`R.U.C. ${data.emisor.ruc}`, xCaja, 50, { width: anchoCaja, align: "center" })
      .text(NOMBRE_DOCUMENTO[data.tipoComprobante], xCaja, doc.y + 4, { width: anchoCaja, align: "center" })
      .text(`${data.serie}-${data.correlativo}`, xCaja, doc.y + 4, { width: anchoCaja, align: "center" });

    doc.moveDown(3);
    let y = Math.max(doc.y, 130);

    // --- Datos del cliente ---
    doc.fontSize(9).font("Helvetica-Bold").text("Cliente:", xIzq, y);
    doc
      .font("Helvetica")
      .text(data.cliente.razonSocial, xIzq + 60, y, { width: anchoUtil - 200 })
      .font("Helvetica-Bold")
      .text("Fecha de emisión:", xIzq + anchoUtil - 180, y, { width: 100 })
      .font("Helvetica")
      .text(formatearFechaPeru(data.fechaEmision), xIzq + anchoUtil - 80, y);

    y += 14;
    doc
      .font("Helvetica-Bold")
      .text("Documento:", xIzq, y)
      .font("Helvetica")
      .text(`${data.cliente.tipoDoc} ${data.cliente.numDoc}`, xIzq + 60, y)
      .font("Helvetica-Bold")
      .text("Moneda:", xIzq + anchoUtil - 180, y, { width: 100 })
      .font("Helvetica")
      .text(data.moneda, xIzq + anchoUtil - 80, y);

    // --- Documento que afecta (solo Nota de Crédito/Débito) ---
    // Bug real que esto corrige: el PDF de una nota no mostraba a qué
    // comprobante afectaba ni el motivo, aunque el dato ya viajaba en el
    // XML (cac:DiscrepancyResponse) — quien recibe el papel no tenía forma
    // de saber qué se estaba anulando/ajustando sin abrir el XML.
    if (data.documentoReferencia) {
      y += 14;
      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .text(
          `Documento que afecta: ${idDocumento(data.documentoReferencia.serie, data.documentoReferencia.correlativo)}`,
          xIzq,
          y,
          { width: anchoUtil },
        );
      y += 12;
      doc
        .font("Helvetica")
        .fontSize(8)
        .text(`Motivo: ${data.motivoDescripcion ?? data.motivoCodigo ?? ""}`, xIzq, y, { width: anchoUtil });
    }

    y += 24;

    // --- Tabla de ítems ---
    const columnas = [
      { titulo: "Cant.", ancho: 40 },
      { titulo: "Unid.", ancho: 40 },
      { titulo: "Descripción", ancho: anchoUtil - 40 - 40 - 70 - 70 },
      { titulo: "V. Unit.", ancho: 70 },
      { titulo: "Importe", ancho: 70 },
    ];

    const GUTTER = 6; // separación entre columnas — sin esto, una columna
    // right-aligned queda pegada contra el borde izquierdo de la siguiente.

    doc.font("Helvetica-Bold").fontSize(8);
    let x = xIzq;
    for (const col of columnas) {
      const alineacion = col.titulo === "Descripción" ? "left" : "right";
      doc.text(col.titulo, x, y, { width: col.ancho - GUTTER, align: alineacion });
      x += col.ancho;
    }
    y += 12;
    doc.moveTo(xIzq, y).lineTo(xIzq + anchoUtil, y).stroke();
    y += 4;

    doc.font("Helvetica").fontSize(8);
    for (const item of data.items) {
      x = xIzq;
      // Importe = valorVenta (neto, sin IGV) — consistente con V. Unit., que
      // también es neto. El IGV se muestra agregado en el bloque de totales.
      const valores = [
        item.cantidad,
        item.unidadMedida,
        item.descripcion,
        formatearMonto(item.valorUnitario),
        formatearMonto(item.valorVenta),
      ];
      valores.forEach((valor, i) => {
        const col = columnas[i];
        const alineacion = col.titulo === "Descripción" ? "left" : "right";
        doc.text(String(valor), x, y, { width: col.ancho - GUTTER, align: alineacion });
        x += col.ancho;
      });
      y += 14;
    }

    y += 6;
    doc.moveTo(xIzq, y).lineTo(xIzq + anchoUtil, y).stroke();
    y += 10;

    // --- Totales ---
    const anchoEtiqueta = 120;
    const xTotales = xIzq + anchoUtil - anchoEtiqueta - 70;
    const filaTotal = (etiqueta: string, valor: string) => {
      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .text(etiqueta, xTotales, y, { width: anchoEtiqueta, align: "right" })
        .font("Helvetica")
        .text(valor, xTotales + anchoEtiqueta, y, { width: 70, align: "right" });
      y += 14;
    };
    filaTotal("Op. Gravada:", `${data.moneda} ${formatearMonto(data.subtotal)}`);
    filaTotal("IGV (18%):", `${data.moneda} ${formatearMonto(data.igv)}`);
    filaTotal("Importe Total:", `${data.moneda} ${formatearMonto(data.total)}`);

    y += 10;
    doc
      .font("Helvetica")
      .fontSize(8)
      .text(`SON: ${montoEnLetras(Number(data.total), data.moneda)}`, xIzq, y, { width: anchoUtil });

    // --- QR + pie de página ---
    const yQr = doc.page.height - doc.page.margins.bottom - 130;
    doc.image(qrPng, xIzq, yQr, { width: 100 });
    doc
      .fontSize(7)
      .font("Helvetica")
      .text("Representación impresa de un comprobante de pago electrónico.", xIzq + 110, yQr, {
        width: anchoUtil - 110,
      })
      .text(`Consulte su validez en: https://www.sunat.gob.pe`, xIzq + 110, doc.y + 2, { width: anchoUtil - 110 })
      .text(`Hash: ${hashDigest}`, xIzq + 110, doc.y + 2, { width: anchoUtil - 110 });

    doc.end();
  });
}
