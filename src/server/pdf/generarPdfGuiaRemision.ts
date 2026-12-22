import { formatearFechaPeru } from "@/lib/fechaPeru";
import { documentoIdentidad } from "@/lib/etiquetas";
import { fechaIsoCorta } from "@/lib/formato";
import { DESCRIPCION_MOTIVO_TRASLADO } from "@/server/sunat/catalogs/catalogo20";
import { esTransportePublico } from "@/server/sunat/catalogs/catalogo18";
import type { GuiaRemisionXmlInput } from "@/server/sunat/ubl/guiaRemision";
import { Lienzo } from "./lienzo";
import { construirContenidoQrGuiaRemision } from "./qrContentGuiaRemision";

const persona = (nombre?: string, tipoDoc?: string, numDoc?: string) =>
  `${nombre ?? ""} (${documentoIdentidad(tipoDoc ?? "", numDoc ?? "")})`;

// Representación impresa (A4) de una Guía de Remisión Remitente. No depende
// de Prisma, igual que generarPdf.ts.
export async function generarPdfGuiaRemision(data: GuiaRemisionXmlInput, hashDigest: string): Promise<Buffer> {
  const motivo = DESCRIPCION_MOTIVO_TRASLADO[data.motivoTraslado] ?? data.motivoTraslado;
  const publico = esTransportePublico(data.modalidadTraslado);

  const hoja = new Lienzo();
  hoja.encabezado(
    { ruc: data.emisor.ruc, razonSocial: data.emisor.razonSocial },
    "GUÍA DE REMISIÓN REMITENTE ELECTRÓNICA",
    `${data.serie}-${data.correlativo}`,
  );

  hoja.datos([
    [
      "Destinatario",
      persona(data.destinatario.razonSocial, data.destinatario.tipoDoc, data.destinatario.numDoc),
    ],
    [
      "Motivo de traslado",
      data.motivoTrasladoDescripcion ? `${motivo}: ${data.motivoTrasladoDescripcion}` : motivo,
    ],
    ["Fecha de emisión", fechaIsoCorta(formatearFechaPeru(data.fechaEmision))],
    ["Inicio del traslado", fechaIsoCorta(formatearFechaPeru(data.fechaInicioTraslado))],
    ["Punto de partida", `${data.partida.direccion} (ubigeo ${data.partida.ubigeo})`],
    ["Punto de llegada", `${data.llegada.direccion} (ubigeo ${data.llegada.ubigeo})`],
    ["Peso bruto total", `${data.pesoBrutoTotal} ${data.pesoBrutoUnidadMedida}`],
    ["Número de bultos", data.numeroBultos ? String(data.numeroBultos) : "-"],
    ["Modalidad de traslado", publico ? "Transporte público" : "Transporte privado"],
    publico
      ? [
          "Transportista",
          persona(data.transportista?.razonSocial, data.transportista?.tipoDoc, data.transportista?.numDoc),
        ]
      : ["Vehículo", `Placa ${data.vehiculo?.placa ?? ""}`],
    publico
      ? null
      : ["Conductor", persona(data.conductor?.nombres, data.conductor?.tipoDoc, data.conductor?.numDoc)],
  ]);
  hoja.espacio(4);

  hoja.tabla(
    [
      { titulo: "Descripción", ancho: hoja.ancho - 220 },
      { titulo: "Código", ancho: 100 },
      { titulo: "Cantidad", ancho: 70, derecha: true },
      { titulo: "Unid.", ancho: 50 },
    ],
    data.items.map((item) => [
      item.descripcion,
      item.codigoProducto ?? "",
      String(Number(item.cantidad)),
      item.unidadMedida,
    ]),
  );

  return hoja.terminar(
    construirContenidoQrGuiaRemision(data, hashDigest),
    "Representación impresa de una Guía de Remisión Remitente electrónica.",
    hashDigest,
  );
}
