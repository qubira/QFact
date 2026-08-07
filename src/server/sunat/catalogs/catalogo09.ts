// Catálogo 09 SUNAT — Tipo de Nota de Crédito (motivo).
export const MOTIVO_NOTA_CREDITO = {
  ANULACION_OPERACION: "01",
  ANULACION_ERROR_RUC: "02",
  CORRECCION_ERROR_DESCRIPCION: "03",
  DESCUENTO_GLOBAL: "04",
  DESCUENTO_POR_ITEM: "05",
  DEVOLUCION_TOTAL: "06",
  DEVOLUCION_POR_ITEM: "07",
  BONIFICACION: "08",
  DISMINUCION_EN_EL_VALOR: "09",
  OTROS_CONCEPTOS: "10",
  AJUSTES_OPERACIONES_EXPORTACION: "11",
  AJUSTES_AFECTOS_AL_IVAP: "12",
} as const;

export type CodigoMotivoNotaCredito = (typeof MOTIVO_NOTA_CREDITO)[keyof typeof MOTIVO_NOTA_CREDITO];

export const DESCRIPCION_MOTIVO_NOTA_CREDITO: Record<string, string> = {
  "01": "Anulación de la operación",
  "02": "Anulación por error en el RUC",
  "03": "Corrección por error en la descripción",
  "04": "Descuento global",
  "05": "Descuento por ítem",
  "06": "Devolución total",
  "07": "Devolución por ítem",
  "08": "Bonificación",
  "09": "Disminución en el valor",
  "10": "Otros conceptos",
  "11": "Ajustes de operaciones de exportación",
  "12": "Ajustes afectos al IVAP",
};
