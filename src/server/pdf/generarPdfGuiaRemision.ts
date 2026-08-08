import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { DESCRIPCION_MOTIVO_TRASLADO } from "@/server/sunat/catalogs/catalogo20";
import { esTransportePublico } from "@/server/sunat/catalogs/catalogo18";
import type { GuiaRemisionXmlInput } from "@/server/sunat/ubl/guiaRemision";
import { construirContenidoQrGuiaRemision } from "./qrContentGuiaRemision";

// Representación impresa (A4) de una Guía de Remisión Remitente ya aceptada
// por SUNAT. No depende de Prisma — mismo criterio que generarPdf.ts.
export async function generarPdfGuiaRemision(data: GuiaRemisionXmlInput, hashDigest: string): Promise<Buffer> {
  const qrPng = await QRCode.toBuffer(construirContenidoQrGuiaRemision(data, hashDigest), {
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

    const anchoCaja = 200;
    const xCaja = xIzq + anchoUtil - anchoCaja;

    doc.fontSize(13).font("Helvetica-Bold").text(data.emisor.razonSocial, xIzq, 40, { width: anchoUtil - anchoCaja - 20 });
    doc.fontSize(9).font("Helvetica").text(`RUC: ${data.emisor.ruc}`, xIzq, doc.y + 4);

    doc.rect(xCaja, 40, anchoCaja, 70).stroke();
    doc
      .fontSize(11)
      .font("Helvetica-Bold")
      .text(`R.U.C. ${data.emisor.ruc}`, xCaja, 50, { width: anchoCaja, align: "center" })
      .text("GUÍA DE REMISIÓN REMITENTE ELECTRÓNICA", xCaja, doc.y + 4, { width: anchoCaja, align: "center" })
      .text(`${data.serie}-${data.correlativo}`, xCaja, doc.y + 4, { width: anchoCaja, align: "center" });

    doc.moveDown(3);
    let y = Math.max(doc.y, 130);

    const fila = (etiqueta: string, valor: string, x = xIzq, anchoEtiqueta = 110) => {
      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .text(etiqueta, x, y, { width: anchoEtiqueta })
        .font("Helvetica")
        .text(valor, x + anchoEtiqueta, y, { width: anchoUtil - (x - xIzq) - anchoEtiqueta });
      y += 14;
    };

    fila("Destinatario:", `${data.destinatario.razonSocial} (${data.destinatario.tipoDoc} ${data.destinatario.numDoc})`);
    fila("Fecha de emisión:", formatearFechaPeru(data.fechaEmision));
    fila("Fecha inicio traslado:", formatearFechaPeru(data.fechaInicioTraslado));
    fila("Motivo de traslado:", `${DESCRIPCION_MOTIVO_TRASLADO[data.motivoTraslado] ?? data.motivoTraslado}${data.motivoTrasladoDescripcion ? ` — ${data.motivoTrasladoDescripcion}` : ""}`);
    fila("Peso bruto total:", `${data.pesoBrutoTotal} ${data.pesoBrutoUnidadMedida}`);
    if (data.numeroBultos) fila("Número de bultos:", String(data.numeroBultos));

    y += 6;
    fila("Punto de partida:", `${data.partida.direccion} (Ubigeo ${data.partida.ubigeo})`);
    fila("Punto de llegada:", `${data.llegada.direccion} (Ubigeo ${data.llegada.ubigeo})`);

    y += 6;
    if (esTransportePublico(data.modalidadTraslado)) {
      fila("Modalidad de traslado:", "Transporte público");
      fila(
        "Transportista:",
        `${data.transportista?.razonSocial ?? ""} (${data.transportista?.tipoDoc ?? ""} ${data.transportista?.numDoc ?? ""})`,
      );
    } else {
      fila("Modalidad de traslado:", "Transporte privado");
      fila("Vehículo (placa):", data.vehiculo?.placa ?? "");
      fila("Conductor:", `${data.conductor?.nombres ?? ""} (${data.conductor?.tipoDoc ?? ""} ${data.conductor?.numDoc ?? ""})`);
    }

    y += 10;

    const columnas = [
      { titulo: "Cant.", ancho: 60 },
      { titulo: "Unid.", ancho: 60 },
      { titulo: "Descripción", ancho: anchoUtil - 60 - 60 - 100 },
      { titulo: "Cód.", ancho: 100 },
    ];
    const GUTTER = 6;

    doc.font("Helvetica-Bold").fontSize(8);
    let x = xIzq;
    for (const col of columnas) {
      doc.text(col.titulo, x, y, { width: col.ancho - GUTTER, align: col.titulo === "Descripción" ? "left" : "right" });
      x += col.ancho;
    }
    y += 12;
    doc.moveTo(xIzq, y).lineTo(xIzq + anchoUtil, y).stroke();
    y += 4;

    doc.font("Helvetica").fontSize(8);
    for (const item of data.items) {
      x = xIzq;
      const valores = [item.cantidad, item.unidadMedida, item.descripcion, item.codigoProducto ?? ""];
      valores.forEach((valor, i) => {
        const col = columnas[i];
        doc.text(String(valor), x, y, { width: col.ancho - GUTTER, align: col.titulo === "Descripción" ? "left" : "right" });
        x += col.ancho;
      });
      y += 14;
    }

    const yQr = doc.page.height - doc.page.margins.bottom - 130;
    doc.image(qrPng, xIzq, yQr, { width: 100 });
    doc
      .fontSize(7)
      .font("Helvetica")
      .text("Representación impresa de una Guía de Remisión Remitente electrónica.", xIzq + 110, yQr, {
        width: anchoUtil - 110,
      })
      .text(`Consulte su validez en: https://www.sunat.gob.pe`, xIzq + 110, doc.y + 2, { width: anchoUtil - 110 })
      .text(`Hash: ${hashDigest}`, xIzq + 110, doc.y + 2, { width: anchoUtil - 110 });

    doc.end();
  });
}
