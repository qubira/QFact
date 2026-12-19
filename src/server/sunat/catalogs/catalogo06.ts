// Catálogo 06 SUNAT — Tipo de Documento de Identidad.
export const TIPO_DOCUMENTO_IDENTIDAD = {
  SIN_DOCUMENTO: "-",
  DOC_TRIB_NO_DOM_SIN_RUC: "0",
  DNI: "1",
  CARNET_EXTRANJERIA: "4",
  RUC: "6",
  PASAPORTE: "7",
  CEDULA_DIPLOMATICA: "A",
} as const;

export const OPCIONES_TIPO_DOCUMENTO_CLIENTE = [
  { codigo: "6", etiqueta: "RUC (11 dígitos)" },
  { codigo: "1", etiqueta: "DNI (8 dígitos)" },
  { codigo: "-", etiqueta: "Sin documento (Boleta < S/ 700)" },
  { codigo: "4", etiqueta: "Carnet de Extranjería" },
  { codigo: "7", etiqueta: "Pasaporte" },
  { codigo: "0", etiqueta: "Doc. Trib. No Domiciliado" },
] as const;

export const TOPE_BOLETA_SIN_DOCUMENTO = 700;
