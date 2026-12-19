// Catálogo 07 SUNAT — Tipo de Afectación del IGV
// y su correspondencia con el Catálogo 05 — Códigos de Tipos de Tributos.
//
// Cubre todas las categorías UBL 2.1 exigidas por SUNAT:
// - Gravado oneroso (10)           -> 1000 / IGV / VAT (18%)
// - Exonerado oneroso (20)         -> 9997 / EXO / VAT (0%)
// - Inafecto oneroso (30)          -> 9998 / INA / FRE (0%)
// - Exportación (40)               -> 9995 / EXP / FRE (0%)
// - Operaciones gratuitas (11-16, 21, 31-36) -> 9996 / GRA / FRE

export type CategoriaTributo = "GRAVADO" | "EXONERADO" | "INAFECTO" | "EXPORTACION" | "GRATUITO";

export interface TributoCatalogo05 {
  categoria: CategoriaTributo;
  codigoTributo: string; // Catálogo 05: 1000, 9997, 9998, 9995, 9996
  nombreTributo: string; // IGV, EXO, INA, EXP, GRA
  codigoInternacional: string; // VAT o FRE
  porcentajeIgv: number; // 18 o 0
  esGratuita: boolean;
}

export interface OpcionAfectacionIgv {
  codigo: string;
  descripcion: string;
  categoria: CategoriaTributo;
  permitidaEnNrus: boolean;
}

const CODIGOS_GRAVADO_ONEROSO = new Set(["10", "17"]);
const CODIGOS_GRAVADO_GRATUITO = new Set(["11", "12", "13", "14", "15", "16"]);
const CODIGOS_EXONERADO_ONEROSO = new Set(["20"]);
const CODIGOS_EXONERADO_GRATUITO = new Set(["21"]);
const CODIGOS_INAFECTO_ONEROSO = new Set(["30"]);
const CODIGOS_INAFECTO_GRATUITO = new Set(["31", "32", "33", "34", "35", "36"]);
const CODIGOS_EXPORTACION = new Set(["40"]);

export const OPCIONES_AFECTACION_IGV: readonly OpcionAfectacionIgv[] = [
  { codigo: "10", descripcion: "10 — Gravado - Operación Onerosa (IGV 18%)", categoria: "GRAVADO", permitidaEnNrus: false },
  { codigo: "20", descripcion: "20 — Exonerado - Operación Onerosa (0% IGV)", categoria: "EXONERADO", permitidaEnNrus: true },
  { codigo: "30", descripcion: "30 — Inafecto - Operación Onerosa (0% IGV)", categoria: "INAFECTO", permitidaEnNrus: true },
  { codigo: "40", descripcion: "40 — Exportación de Bienes o Servicios (0% IGV)", categoria: "EXPORTACION", permitidaEnNrus: false },
  { codigo: "11", descripcion: "11 — Gravado - Retiro por premio (Gratuita)", categoria: "GRATUITO", permitidaEnNrus: false },
  { codigo: "12", descripcion: "12 — Gravado - Retiro por donación (Gratuita)", categoria: "GRATUITO", permitidaEnNrus: false },
  { codigo: "13", descripcion: "13 — Gravado - Retiro (Gratuita)", categoria: "GRATUITO", permitidaEnNrus: false },
  { codigo: "14", descripcion: "14 — Gravado - Retiro por publicidad (Gratuita)", categoria: "GRATUITO", permitidaEnNrus: false },
  { codigo: "15", descripcion: "15 — Gravado - Bonificaciones (Gratuita)", categoria: "GRATUITO", permitidaEnNrus: false },
  { codigo: "16", descripcion: "16 — Gravado - Retiro para trabajadores (Gratuita)", categoria: "GRATUITO", permitidaEnNrus: false },
  { codigo: "21", descripcion: "21 — Exonerado - Transferencia gratuita", categoria: "GRATUITO", permitidaEnNrus: true },
  { codigo: "31", descripcion: "31 — Inafecto - Retiro por bonificación (Gratuita)", categoria: "GRATUITO", permitidaEnNrus: true },
  { codigo: "32", descripcion: "32 — Inafecto - Retiro (Gratuita)", categoria: "GRATUITO", permitidaEnNrus: true },
  { codigo: "33", descripcion: "33 — Inafecto - Retiro por muestras médicas (Gratuita)", categoria: "GRATUITO", permitidaEnNrus: true },
  { codigo: "34", descripcion: "34 — Inafecto - Retiro por convenio colectivo (Gratuita)", categoria: "GRATUITO", permitidaEnNrus: true },
  { codigo: "35", descripcion: "35 — Inafecto - Retiro por premio (Gratuita)", categoria: "GRATUITO", permitidaEnNrus: true },
  { codigo: "36", descripcion: "36 — Inafecto - Retiro por publicidad (Gratuita)", categoria: "GRATUITO", permitidaEnNrus: true },
] as const;

export const CODIGOS_AFECTACION_VALIDOS = new Set(OPCIONES_AFECTACION_IGV.map((o) => o.codigo).concat(["17"]));

export function esOperacionGravada(codigo: string): boolean {
  return CODIGOS_GRAVADO_ONEROSO.has(codigo);
}

export function esOperacionExonerada(codigo: string): boolean {
  return CODIGOS_EXONERADO_ONEROSO.has(codigo);
}

export function esOperacionInafecta(codigo: string): boolean {
  return CODIGOS_INAFECTO_ONEROSO.has(codigo);
}

export function esOperacionExportacion(codigo: string): boolean {
  return CODIGOS_EXPORTACION.has(codigo);
}

export function esOperacionGratuita(codigo: string): boolean {
  return (
    CODIGOS_GRAVADO_GRATUITO.has(codigo) ||
    CODIGOS_EXONERADO_GRATUITO.has(codigo) ||
    CODIGOS_INAFECTO_GRATUITO.has(codigo)
  );
}

export function esGratuitaGravada(codigo: string): boolean {
  return CODIGOS_GRAVADO_GRATUITO.has(codigo);
}

export function obtenerTributoPorAfectacion(codigo: string): TributoCatalogo05 {
  if (CODIGOS_GRAVADO_ONEROSO.has(codigo)) {
    return {
      categoria: "GRAVADO",
      codigoTributo: "1000",
      nombreTributo: "IGV",
      codigoInternacional: "VAT",
      porcentajeIgv: 18,
      esGratuita: false,
    };
  }
  if (CODIGOS_EXONERADO_ONEROSO.has(codigo)) {
    return {
      categoria: "EXONERADO",
      codigoTributo: "9997",
      nombreTributo: "EXO",
      codigoInternacional: "VAT",
      porcentajeIgv: 0,
      esGratuita: false,
    };
  }
  if (CODIGOS_INAFECTO_ONEROSO.has(codigo)) {
    return {
      categoria: "INAFECTO",
      codigoTributo: "9998",
      nombreTributo: "INA",
      codigoInternacional: "FRE",
      porcentajeIgv: 0,
      esGratuita: false,
    };
  }
  if (CODIGOS_EXPORTACION.has(codigo)) {
    return {
      categoria: "EXPORTACION",
      codigoTributo: "9995",
      nombreTributo: "EXP",
      codigoInternacional: "FRE",
      porcentajeIgv: 0,
      esGratuita: false,
    };
  }
  if (esOperacionGratuita(codigo)) {
    return {
      categoria: "GRATUITO",
      codigoTributo: "9996",
      nombreTributo: "GRA",
      codigoInternacional: "FRE",
      porcentajeIgv: CODIGOS_GRAVADO_GRATUITO.has(codigo) ? 18 : 0,
      esGratuita: true,
    };
  }

  // Fallback conservador para códigos no reconocidos explícitamente
  return {
    categoria: "INAFECTO",
    codigoTributo: "9998",
    nombreTributo: "INA",
    codigoInternacional: "FRE",
    porcentajeIgv: 0,
    esGratuita: false,
  };
}
