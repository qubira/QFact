import { formatearFechaPeru } from "@/lib/fechaPeru";
import { CODIGO_TIPO_DOCUMENTO } from "@/server/sunat/catalogs/catalogo01";
import type { ComprobanteXmlInput } from "@/server/sunat/ubl";

// Formato de contenido del QR exigido por SUNAT (Anexo N° 55 — mismo formato
// usado consistentemente por todo el ecosistema de facturación electrónica
// Perú): 10 campos separados por "|", con un "|" final.
//
// RUC emisor | tipoDoc | serie | correlativo | IGV | total | fechaEmision |
// tipoDocCliente | numDocCliente | hashDigest |
export function construirContenidoQr(data: ComprobanteXmlInput, hashDigest: string): string {
  const tipoDoc = CODIGO_TIPO_DOCUMENTO[data.tipoComprobante];
  const fecha = formatearFechaPeru(data.fechaEmision);

  const campos = [
    data.emisor.ruc,
    tipoDoc,
    data.serie,
    String(data.correlativo),
    data.igv,
    data.total,
    fecha,
    data.cliente.tipoDoc,
    data.cliente.numDoc,
    hashDigest,
  ];

  return `${campos.join("|")}|`;
}
