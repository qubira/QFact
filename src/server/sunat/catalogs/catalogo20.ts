// Catálogo 20 SUNAT — Motivo de Traslado (Guía de Remisión Remitente).
// Subconjunto de los motivos más comunes; se completa según necesidad real.
export const MOTIVO_TRASLADO = {
  VENTA: "01",
  COMPRA: "02",
  VENTA_ENTREGA_TERCEROS: "03",
  TRASLADO_ENTRE_ESTABLECIMIENTOS: "04",
  CONSIGNACION: "05",
  DEVOLUCION: "06",
  RECOJO_BIENES_TRANSFORMADOS: "07",
  IMPORTACION: "08",
  EXPORTACION: "09",
  TRANSFORMACION: "10",
  OTROS: "13",
  VENTA_SUJETA_CONFIRMACION: "14",
  TRASLADO_EMISOR_ITINERANTE_CP: "18",
  TRASLADO_ZONA_PRIMARIA: "19",
} as const;

export type CodigoMotivoTraslado = (typeof MOTIVO_TRASLADO)[keyof typeof MOTIVO_TRASLADO];

export const DESCRIPCION_MOTIVO_TRASLADO: Record<string, string> = {
  "01": "Venta",
  "02": "Compra",
  "03": "Venta con entrega a terceros",
  "04": "Traslado entre establecimientos de la misma empresa",
  "05": "Consignación",
  "06": "Devolución",
  "07": "Recojo de bienes transformados",
  "08": "Importación",
  "09": "Exportación",
  "10": "Traslado de bienes para transformación",
  "13": "Otros",
  "14": "Venta sujeta a confirmación del comprador",
  "18": "Traslado emisor itinerante CP",
  "19": "Traslado a zona primaria",
};

// El motivo de importación exige el número de DAM y el motivo de
// exportación requiere puerto/aeropuerto de embarque — no soportado
// todavía; ver server/sunat/ubl/guiaRemision.ts.
export function requiereDatosAduaneros(codigoMotivoTraslado: string): boolean {
  return codigoMotivoTraslado === MOTIVO_TRASLADO.IMPORTACION || codigoMotivoTraslado === MOTIVO_TRASLADO.EXPORTACION;
}
