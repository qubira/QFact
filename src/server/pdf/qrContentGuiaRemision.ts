import { formatearFechaPeru } from "@/lib/fechaPeru";
import { CODIGO_TIPO_DOCUMENTO } from "@/server/sunat/catalogs/catalogo01";
import { TipoComprobante } from "@/generated/prisma/client";
import type { GuiaRemisionXmlInput } from "@/server/sunat/ubl/guiaRemision";

// Igual advertencia que server/sunat/ubl/guiaRemision.ts: no hay un
// comprobante real de SUNAT que confirme el orden exacto de campos del QR
// para Guía de Remisión (el Anexo N° 55 sí lo define, distinto al de un
// comprobante de pago porque no hay IGV/total). Reconstruido por analogía
// con qrContent.ts — verificar antes de confiar en el QR en Producción.
export function construirContenidoQrGuiaRemision(data: GuiaRemisionXmlInput, hashDigest: string): string {
  const tipoDoc = CODIGO_TIPO_DOCUMENTO[TipoComprobante.GUIA_REMISION_REMITENTE];
  const fecha = formatearFechaPeru(data.fechaEmision);

  const campos = [
    data.emisor.ruc,
    tipoDoc,
    data.serie,
    String(data.correlativo),
    fecha,
    data.destinatario.tipoDoc,
    data.destinatario.numDoc,
    hashDigest,
  ];

  return `${campos.join("|")}|`;
}
