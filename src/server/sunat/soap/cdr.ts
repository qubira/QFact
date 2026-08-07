import { EstadoComprobante } from "@/generated/prisma/client";

export interface CdrParseado {
  codigoRespuesta: string;
  descripcion: string;
  notas: string[];
}

// El CDR es un ApplicationResponse-2 (UBL) pequeño y de estructura estable;
// se extraen los campos con regex en vez de armar un parser UBL completo
// solo para esto (mismo criterio que signer.ts#extraerDigestValue).
export function parsearCdr(cdrXml: string): CdrParseado {
  const codigoRespuesta = /<cbc:ResponseCode>([^<]*)<\/cbc:ResponseCode>/.exec(cdrXml)?.[1] ?? "";
  const descripcion = /<cbc:Description>([^<]*)<\/cbc:Description>/.exec(cdrXml)?.[1] ?? "";
  const notas = [...cdrXml.matchAll(/<cbc:Note>([^<]*)<\/cbc:Note>/g)].map((m) => m[1]);

  if (!codigoRespuesta) {
    throw new Error("No se pudo extraer cbc:ResponseCode del CDR — ¿el XML recibido es realmente un CDR?");
  }

  return { codigoRespuesta, descripcion, notas };
}

// SUNAT solo distingue aceptado (0) / rechazado (cualquier otro código) en
// el CDR. "OBSERVADO" es una clasificación nuestra: aceptado pero con notas
// de advertencia — coincide con el estado que ya modelamos en el schema.
export function estadoDesdeCdr(cdr: CdrParseado): EstadoComprobante {
  if (cdr.codigoRespuesta !== "0") {
    return EstadoComprobante.RECHAZADO;
  }
  return cdr.notas.length > 0 ? EstadoComprobante.OBSERVADO : EstadoComprobante.ACEPTADO;
}
