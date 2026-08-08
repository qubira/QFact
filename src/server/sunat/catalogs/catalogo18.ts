// Catálogo 18 SUNAT — Modalidad de Traslado (Guía de Remisión Remitente).
export const MODALIDAD_TRASLADO = {
  TRANSPORTE_PUBLICO: "01",
  TRANSPORTE_PRIVADO: "02",
} as const;

export type CodigoModalidadTraslado = (typeof MODALIDAD_TRASLADO)[keyof typeof MODALIDAD_TRASLADO];

export function esTransportePublico(codigoModalidadTraslado: string): boolean {
  return codigoModalidadTraslado === MODALIDAD_TRASLADO.TRANSPORTE_PUBLICO;
}
