// Catálogo 10 SUNAT — Tipo de Nota de Débito (motivo).
export const MOTIVO_NOTA_DEBITO = {
  INTERESES_POR_MORA: "01",
  AUMENTO_EN_EL_VALOR: "02",
  PENALIDADES: "03",
  OTROS_CONCEPTOS: "10",
  AJUSTES_OPERACIONES_EXPORTACION: "11",
  AJUSTES_AFECTOS_AL_IVAP: "12",
} as const;

export type CodigoMotivoNotaDebito = (typeof MOTIVO_NOTA_DEBITO)[keyof typeof MOTIVO_NOTA_DEBITO];

export const DESCRIPCION_MOTIVO_NOTA_DEBITO: Record<string, string> = {
  "01": "Intereses por mora",
  "02": "Aumento en el valor",
  "03": "Penalidades",
  "10": "Otros conceptos",
  "11": "Ajustes de operaciones de exportación",
  "12": "Ajustes afectos al IVAP",
};
