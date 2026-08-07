// Catálogo 07 SUNAT — Tipo de Afectación del IGV.
// Subconjunto suficiente para calcular totales en el módulo de emisión; se
// completa con las descripciones completas cuando se construya el XML UBL.
const CODIGOS_GRAVADOS = new Set([
  "10", // Gravado - Operación Onerosa
  "11", // Gravado - Retiro por premio
  "12", // Gravado - Retiro por donación
  "13", // Gravado - Retiro
  "14", // Gravado - Retiro por publicidad
  "15", // Gravado - Bonificaciones
  "16", // Gravado - Retiro por entrega a trabajadores
  "17", // Gravado - IVAP
]);

export function esOperacionGravada(codigoTipoAfectacionIgv: string): boolean {
  return CODIGOS_GRAVADOS.has(codigoTipoAfectacionIgv);
}
