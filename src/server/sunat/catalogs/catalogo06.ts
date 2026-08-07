// Catálogo 06 SUNAT — Tipo de Documento de Identidad (referencia; el código
// llega ya resuelto desde quien llama al módulo de emisión, no se valida aquí).
export const TIPO_DOCUMENTO_IDENTIDAD = {
  DOC_TRIB_NO_DOM_SIN_RUC: "0",
  DNI: "1",
  CARNET_EXTRANJERIA: "4",
  RUC: "6",
  PASAPORTE: "7",
  CEDULA_DIPLOMATICA: "A",
} as const;
