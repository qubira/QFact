// Reglas tributarias SUNAT para los 4 regímenes disponibles con RUC 10
// (Persona Natural con Negocio):
// 1. NRUS — Nuevo Régimen Único Simplificado
// 2. RER  — Régimen Especial de Renta
// 3. RMT  — Régimen MYPE Tributario
// 4. RG   — Régimen General
//
// Valores vigentes 2026: UIT = S/ 5,500 (D.S. N° 301-2025-EF).

import { RegimenTributario, TipoComprobante } from "@/generated/prisma/enums";
import { esRuc10 } from "./ruc";
import { esOperacionGravada, esOperacionExportacion, esGratuitaGravada } from "./catalogs/tipoAfectacionIgv";

export const UIT_2026 = 5500;

export const NRUS_CAT1_TOPE_MENSUAL = 5000;
export const NRUS_CAT1_CUOTA = 20;
export const NRUS_CAT2_TOPE_MENSUAL = 8000;
export const NRUS_CAT2_CUOTA = 50;
export const NRUS_TOPE_ANUAL = 96000;

export const RER_TOPE_ANUAL = 525000;
export const RER_TASA_RENTA = 0.015; // 1.5% mensual definitivo

export const RMT_TRAMO_1_UIT = 300; // 1% hasta 300 UIT anuales
export const RMT_TRAMO_1_SOLES = RMT_TRAMO_1_UIT * UIT_2026; // S/ 1,650,000
export const RMT_TOPE_ANUAL_UIT = 1700;
export const RMT_TOPE_ANUAL_SOLES = RMT_TOPE_ANUAL_UIT * UIT_2026; // S/ 9,350,000
export const RMT_TASA_TRAMO_1 = 0.01; // 1.0%
export const RMT_TASA_TRAMO_2 = 0.015; // 1.5% (o coeficiente)

export const RG_TASA_RENTA_BASE = 0.015; // 1.5% (o coeficiente)

export interface InfoRegimenTributario {
  codigo: RegimenTributario;
  nombre: string;
  nombreCorto: string;
  descripcion: string;
  soloRuc10: boolean;
  comprobantesPermitidos: readonly TipoComprobante[];
  discriminaIgv: boolean;
  afectacionIgvDefecto: string;
  topeMensualSoles: number | null;
  topeAnualSoles: number | null;
  resumenTributos: string;
  requiereDeclaracionAnual: boolean;
  notaDeclaracionAnual: string;
}

export const REGIMENES_TRIBUTARIOS: Record<RegimenTributario, InfoRegimenTributario> = {
  [RegimenTributario.NRUS]: {
    codigo: RegimenTributario.NRUS,
    nombre: "Nuevo Régimen Único Simplificado (NRUS)",
    nombreCorto: "Nuevo RUS",
    descripcion: "Exclusivo para Persona Natural con Negocio (RUC 10) de venta a consumidor final.",
    soloRuc10: true,
    comprobantesPermitidos: [
      TipoComprobante.BOLETA,
      TipoComprobante.NOTA_CREDITO,
      TipoComprobante.NOTA_DEBITO,
      TipoComprobante.GUIA_REMISION_REMITENTE,
    ],
    discriminaIgv: false,
    afectacionIgvDefecto: "20", // Exonerado (sin IGV discriminado)
    topeMensualSoles: NRUS_CAT2_TOPE_MENSUAL,
    topeAnualSoles: NRUS_TOPE_ANUAL,
    resumenTributos: "Cuota única mensual: S/ 20 (hasta S/ 5,000) o S/ 50 (hasta S/ 8,000). No paga IGV aparte.",
    requiereDeclaracionAnual: false,
    notaDeclaracionAnual: "No presenta Declaración Jurada Anual ni libros contables.",
  },
  [RegimenTributario.RER]: {
    codigo: RegimenTributario.RER,
    nombre: "Régimen Especial de Renta (RER)",
    nombreCorto: "RER",
    descripcion: "Para negocios de comercio, industria o servicios con ingresos/compras hasta S/ 525,000/año.",
    soloRuc10: false,
    comprobantesPermitidos: [
      TipoComprobante.FACTURA,
      TipoComprobante.BOLETA,
      TipoComprobante.NOTA_CREDITO,
      TipoComprobante.NOTA_DEBITO,
      TipoComprobante.GUIA_REMISION_REMITENTE,
    ],
    discriminaIgv: true,
    afectacionIgvDefecto: "10",
    topeMensualSoles: null,
    topeAnualSoles: RER_TOPE_ANUAL,
    resumenTributos: "IGV 18% mensual + 1.5% Impuesto a la Renta mensual (pago definitivo).",
    requiereDeclaracionAnual: false,
    notaDeclaracionAnual: "No presenta Declaración Jurada Anual. Lleva Registro de Compras y Registro de Ventas (SIRE).",
  },
  [RegimenTributario.RMT]: {
    codigo: RegimenTributario.RMT,
    nombre: "Régimen MYPE Tributario (RMT)",
    nombreCorto: "MYPE Tributario",
    descripcion: "Para micro y pequeñas empresas hasta 1,700 UIT (S/ 9,350,000) de ingresos netos anuales.",
    soloRuc10: false,
    comprobantesPermitidos: [
      TipoComprobante.FACTURA,
      TipoComprobante.BOLETA,
      TipoComprobante.NOTA_CREDITO,
      TipoComprobante.NOTA_DEBITO,
      TipoComprobante.GUIA_REMISION_REMITENTE,
    ],
    discriminaIgv: true,
    afectacionIgvDefecto: "10",
    topeMensualSoles: null,
    topeAnualSoles: RMT_TOPE_ANUAL_SOLES,
    resumenTributos: "IGV 18% mensual + Pago a cuenta IR 1% (hasta 300 UIT) o 1.5%/coeficiente (> 300 UIT).",
    requiereDeclaracionAnual: true,
    notaDeclaracionAnual: "DJ Anual: 10% sobre las primeras 15 UIT de renta neta y 29.5% sobre el exceso.",
  },
  [RegimenTributario.RG]: {
    codigo: RegimenTributario.RG,
    nombre: "Régimen General (RG)",
    nombreCorto: "Régimen General",
    descripcion: "Sin límite de ingresos ni restricción de actividades económicas.",
    soloRuc10: false,
    comprobantesPermitidos: [
      TipoComprobante.FACTURA,
      TipoComprobante.BOLETA,
      TipoComprobante.NOTA_CREDITO,
      TipoComprobante.NOTA_DEBITO,
      TipoComprobante.GUIA_REMISION_REMITENTE,
    ],
    discriminaIgv: true,
    afectacionIgvDefecto: "10",
    topeMensualSoles: null,
    topeAnualSoles: null,
    resumenTributos: "IGV 18% mensual + Pago a cuenta IR 1.5% o coeficiente según ejercicio anterior.",
    requiereDeclaracionAnual: true,
    notaDeclaracionAnual: "DJ Anual: 29.5% sobre la renta neta anual.",
  },
};

export const LISTA_REGIMENES: readonly InfoRegimenTributario[] = [
  REGIMENES_TRIBUTARIOS[RegimenTributario.NRUS],
  REGIMENES_TRIBUTARIOS[RegimenTributario.RER],
  REGIMENES_TRIBUTARIOS[RegimenTributario.RMT],
  REGIMENES_TRIBUTARIOS[RegimenTributario.RG],
];

export function validarRegimenParaRuc(
  regimen: RegimenTributario,
  ruc: string,
): { valido: boolean; mensaje?: string } {
  if (regimen === RegimenTributario.NRUS && !esRuc10(ruc)) {
    return {
      valido: false,
      mensaje: "El Nuevo RUS (NRUS) es exclusivo para Personas Naturales con Negocio (RUC que empieza con 10).",
    };
  }
  return { valido: true };
}

export function esComprobantePermitidoEnRegimen(
  regimen: RegimenTributario,
  tipoComprobante: TipoComprobante,
): boolean {
  return REGIMENES_TRIBUTARIOS[regimen].comprobantesPermitidos.includes(tipoComprobante);
}

export function esAfectacionPermitidaEnRegimen(
  regimen: RegimenTributario,
  tipoAfectacionIgv: string,
): boolean {
  if (regimen !== RegimenTributario.NRUS) {
    return true;
  }
  // En NRUS no se discrimina IGV (no da derecho a crédito fiscal) ni se exporta con factura gravada.
  if (esOperacionGravada(tipoAfectacionIgv) || esGratuitaGravada(tipoAfectacionIgv) || esOperacionExportacion(tipoAfectacionIgv)) {
    return false;
  }
  return true;
}

// Series por defecto al dar de alta un emisor según su régimen tributario.
// Nota SUNAT: las Notas de Crédito/Débito sobre Factura usan serie F (FC01/FD01)
// y sobre Boleta usan serie B (BC01/BD01).
export function seriesPorDefectoParaRegimen(
  regimen: RegimenTributario,
): Array<{ tipoComprobante: TipoComprobante; serie: string }> {
  if (regimen === RegimenTributario.NRUS) {
    return [
      { tipoComprobante: TipoComprobante.BOLETA, serie: "B001" },
      { tipoComprobante: TipoComprobante.NOTA_CREDITO, serie: "BC01" },
      { tipoComprobante: TipoComprobante.NOTA_DEBITO, serie: "BD01" },
      { tipoComprobante: TipoComprobante.GUIA_REMISION_REMITENTE, serie: "T001" },
    ];
  }

  return [
    { tipoComprobante: TipoComprobante.FACTURA, serie: "F001" },
    { tipoComprobante: TipoComprobante.BOLETA, serie: "B001" },
    { tipoComprobante: TipoComprobante.NOTA_CREDITO, serie: "FC01" },
    { tipoComprobante: TipoComprobante.NOTA_CREDITO, serie: "BC01" },
    { tipoComprobante: TipoComprobante.NOTA_DEBITO, serie: "FD01" },
    { tipoComprobante: TipoComprobante.NOTA_DEBITO, serie: "BD01" },
    { tipoComprobante: TipoComprobante.GUIA_REMISION_REMITENTE, serie: "T001" },
  ];
}

export interface CalculoTributosInput {
  regimen: RegimenTributario;
  categoriaNrus?: number | null;
  coeficienteRenta?: number | null;
  // Base imponible neta del mes (facturas + boletas + ND - NC, en PEN)
  ingresosNetosMes: number;
  // Total bruto facturado del mes (subtotal + IGV, para control de tope NRUS)
  totalBrutoMes: number;
  // IGV débito fiscal de las ventas gravadas del mes (sin descontar crédito fiscal de compras)
  igvDebitoFiscalMes: number;
  // Ingresos netos acumulados en el año calendario (incluyendo este mes)
  ingresosAcumuladosAnio: number;
}

export interface AlertaTributaria {
  nivel: "info" | "warning" | "danger";
  mensaje: string;
}

export interface ResultadoTributosMensuales {
  regimen: RegimenTributario;
  igvDebitoFiscal: number;
  impuestoRentaMensual: number;
  cuotaNrus: number | null;
  categoriaNrusSugerida: 1 | 2 | null;
  tasaRentaAplicada: number | null; // ej. 0.01, 0.015 o coeficiente
  etiquetaRenta: string;
  totalTributosEstimados: number;
  porcentajeTopeMensual: number | null;
  porcentajeTopeAnual: number | null;
  alertas: AlertaTributaria[];
}

function redondear2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function calcularTributosMensuales(input: CalculoTributosInput): ResultadoTributosMensuales {
  const ingresosNetos = Math.max(0, input.ingresosNetosMes);
  const totalBruto = Math.max(0, input.totalBrutoMes);
  const igvDebito = Math.max(0, input.igvDebitoFiscalMes);
  const acumuladoAnio = Math.max(0, input.ingresosAcumuladosAnio);
  const alertas: AlertaTributaria[] = [];

  if (input.regimen === RegimenTributario.NRUS) {
    const montoControl = totalBruto;
    const categoriaSugerida: 1 | 2 = montoControl <= NRUS_CAT1_TOPE_MENSUAL ? 1 : 2;
    const cuota = categoriaSugerida === 1 ? NRUS_CAT1_CUOTA : NRUS_CAT2_CUOTA;

    if (montoControl > NRUS_CAT2_TOPE_MENSUAL) {
      alertas.push({
        nivel: "danger",
        mensaje: `Tus ventas del mes (S/ ${montoControl.toFixed(2)}) superan el límite máximo del Nuevo RUS (S/ ${NRUS_CAT2_TOPE_MENSUAL.toFixed(2)}/mes). Debes cambiar al RER, RMT o Régimen General.`,
      });
    } else if (montoControl > NRUS_CAT1_TOPE_MENSUAL) {
      alertas.push({
        nivel: "warning",
        mensaje: `Superaste S/ ${NRUS_CAT1_TOPE_MENSUAL.toFixed(2)} este mes: corresponde Categoría 2 del NRUS (cuota fija S/ ${NRUS_CAT2_CUOTA}.00).`,
      });
    } else if (montoControl >= NRUS_CAT1_TOPE_MENSUAL * 0.85) {
      alertas.push({
        nivel: "info",
        mensaje: `Estás cerca del tope de Categoría 1 (S/ ${NRUS_CAT1_TOPE_MENSUAL.toFixed(2)}/mes). Si lo superas pasarás a cuota de S/ ${NRUS_CAT2_CUOTA}.00.`,
      });
    }

    if (acumuladoAnio > NRUS_TOPE_ANUAL) {
      alertas.push({
        nivel: "danger",
        mensaje: `Tus ingresos acumulados del año (S/ ${acumuladoAnio.toFixed(2)}) superan el tope anual del Nuevo RUS (S/ ${NRUS_TOPE_ANUAL.toFixed(2)}).`,
      });
    }

    if (input.categoriaNrus === 1 && categoriaSugerida === 2) {
      alertas.push({
        nivel: "warning",
        mensaje: "Tu categoría NRUS declarada es 1, pero tus ventas de este mes requieren declarar Categoría 2.",
      });
    }

    return {
      regimen: input.regimen,
      igvDebitoFiscal: 0,
      impuestoRentaMensual: 0,
      cuotaNrus: montoControl > 0 ? cuota : input.categoriaNrus === 2 ? NRUS_CAT2_CUOTA : NRUS_CAT1_CUOTA,
      categoriaNrusSugerida: categoriaSugerida,
      tasaRentaAplicada: null,
      etiquetaRenta: `Cuota única NRUS Categoría ${categoriaSugerida}`,
      totalTributosEstimados: montoControl > 0 ? cuota : input.categoriaNrus === 2 ? NRUS_CAT2_CUOTA : NRUS_CAT1_CUOTA,
      porcentajeTopeMensual: Math.min(100, redondear2((montoControl / NRUS_CAT2_TOPE_MENSUAL) * 100)),
      porcentajeTopeAnual: Math.min(100, redondear2((acumuladoAnio / NRUS_TOPE_ANUAL) * 100)),
      alertas,
    };
  }

  if (input.regimen === RegimenTributario.RER) {
    const renta = redondear2(ingresosNetos * RER_TASA_RENTA);
    const igv = redondear2(igvDebito);

    if (acumuladoAnio > RER_TOPE_ANUAL) {
      alertas.push({
        nivel: "danger",
        mensaje: `Tus ingresos acumulados del año (S/ ${acumuladoAnio.toFixed(2)}) superan el límite del RER (S/ ${RER_TOPE_ANUAL.toFixed(2)}). Debes migrar a RMT o Régimen General.`,
      });
    } else if (acumuladoAnio >= RER_TOPE_ANUAL * 0.85) {
      alertas.push({
        nivel: "warning",
        mensaje: `Has utilizado más del 85% del tope anual del RER (S/ ${RER_TOPE_ANUAL.toFixed(2)}).`,
      });
    }

    return {
      regimen: input.regimen,
      igvDebitoFiscal: igv,
      impuestoRentaMensual: renta,
      cuotaNrus: null,
      categoriaNrusSugerida: null,
      tasaRentaAplicada: RER_TASA_RENTA,
      etiquetaRenta: "Impuesto a la Renta RER (1.5% definitivo)",
      totalTributosEstimados: redondear2(igv + renta),
      porcentajeTopeMensual: null,
      porcentajeTopeAnual: Math.min(100, redondear2((acumuladoAnio / RER_TOPE_ANUAL) * 100)),
      alertas,
    };
  }

  if (input.regimen === RegimenTributario.RMT) {
    const supera300Uit = acumuladoAnio > RMT_TRAMO_1_SOLES;
    const tasaBase = supera300Uit
      ? Math.max(RMT_TASA_TRAMO_2, input.coeficienteRenta ?? 0)
      : RMT_TASA_TRAMO_1;
    const renta = redondear2(ingresosNetos * tasaBase);
    const igv = redondear2(igvDebito);

    if (acumuladoAnio > RMT_TOPE_ANUAL_SOLES) {
      alertas.push({
        nivel: "danger",
        mensaje: `Superaste el límite anual de 1,700 UIT (S/ ${RMT_TOPE_ANUAL_SOLES.toFixed(2)}) del RMT. Corresponde pasar al Régimen General.`,
      });
    } else if (supera300Uit) {
      alertas.push({
        nivel: "warning",
        mensaje: `Superaste 300 UIT (S/ ${RMT_TRAMO_1_SOLES.toFixed(2)}) en el año: el pago a cuenta de Renta pasa de 1.0% a ${(tasaBase * 100).toFixed(2)}%.`,
      });
    } else if (acumuladoAnio >= RMT_TRAMO_1_SOLES * 0.85) {
      alertas.push({
        nivel: "info",
        mensaje: `Estás cerca de 300 UIT (S/ ${RMT_TRAMO_1_SOLES.toFixed(2)}). Al superarlo la tasa mensual de Renta sube de 1% a 1.5% o coeficiente.`,
      });
    }

    return {
      regimen: input.regimen,
      igvDebitoFiscal: igv,
      impuestoRentaMensual: renta,
      cuotaNrus: null,
      categoriaNrusSugerida: null,
      tasaRentaAplicada: tasaBase,
      etiquetaRenta: supera300Uit
        ? `Pago a cuenta IR RMT (${(tasaBase * 100).toFixed(2)}% > 300 UIT)`
        : "Pago a cuenta IR RMT (1.0% <= 300 UIT)",
      totalTributosEstimados: redondear2(igv + renta),
      porcentajeTopeMensual: null,
      porcentajeTopeAnual: Math.min(100, redondear2((acumuladoAnio / RMT_TOPE_ANUAL_SOLES) * 100)),
      alertas,
    };
  }

  // Régimen General (RG)
  const tasaRg = Math.max(RG_TASA_RENTA_BASE, input.coeficienteRenta ?? 0);
  const renta = redondear2(ingresosNetos * tasaRg);
  const igv = redondear2(igvDebito);

  return {
    regimen: input.regimen,
    igvDebitoFiscal: igv,
    impuestoRentaMensual: renta,
    cuotaNrus: null,
    categoriaNrusSugerida: null,
    tasaRentaAplicada: tasaRg,
    etiquetaRenta:
      input.coeficienteRenta && input.coeficienteRenta > RG_TASA_RENTA_BASE
        ? `Pago a cuenta IR RG (coeficiente ${(tasaRg * 100).toFixed(2)}%)`
        : "Pago a cuenta IR RG (1.5%)",
    totalTributosEstimados: redondear2(igv + renta),
    porcentajeTopeMensual: null,
    porcentajeTopeAnual: null,
    alertas,
  };
}
