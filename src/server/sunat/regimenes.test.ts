import { describe, expect, it } from "vitest";
import { RegimenTributario, TipoComprobante } from "@/generated/prisma/client";
import {
  calcularTributosMensuales,
  esAfectacionPermitidaEnRegimen,
  esComprobantePermitidoEnRegimen,
  NRUS_CAT1_CUOTA,
  NRUS_CAT2_CUOTA,
  RER_TOPE_ANUAL,
  RMT_TOPE_ANUAL_SOLES,
  RMT_TRAMO_1_SOLES,
  seriesPorDefectoParaRegimen,
  validarRegimenParaRuc,
} from "./regimenes";

describe("regimenes.ts — los 4 regímenes tributarios para RUC 10", () => {
  it("permite los 4 regímenes (NRUS, RER, RMT, RG) para un RUC 10", () => {
    for (const regimen of [
      RegimenTributario.NRUS,
      RegimenTributario.RER,
      RegimenTributario.RMT,
      RegimenTributario.RG,
    ]) {
      expect(validarRegimenParaRuc(regimen, "10764275981").valido).toBe(true);
    }
  });

  it("rechaza NRUS para RUC 20 (exclusivo para RUC 10)", () => {
    expect(validarRegimenParaRuc(RegimenTributario.NRUS, "20100047218").valido).toBe(false);
    expect(validarRegimenParaRuc(RegimenTributario.RER, "20100047218").valido).toBe(true);
    expect(validarRegimenParaRuc(RegimenTributario.RMT, "20100047218").valido).toBe(true);
    expect(validarRegimenParaRuc(RegimenTributario.RG, "20100047218").valido).toBe(true);
  });

  it("NRUS bloquea FACTURA e IGV gravado (10), pero permite BOLETA y Exonerado/Inafecto (20/30)", () => {
    expect(esComprobantePermitidoEnRegimen(RegimenTributario.NRUS, TipoComprobante.FACTURA)).toBe(false);
    expect(esComprobantePermitidoEnRegimen(RegimenTributario.NRUS, TipoComprobante.BOLETA)).toBe(true);
    expect(esComprobantePermitidoEnRegimen(RegimenTributario.NRUS, TipoComprobante.NOTA_CREDITO)).toBe(true);
    expect(esComprobantePermitidoEnRegimen(RegimenTributario.NRUS, TipoComprobante.GUIA_REMISION_REMITENTE)).toBe(true);

    expect(esAfectacionPermitidaEnRegimen(RegimenTributario.NRUS, "10")).toBe(false);
    expect(esAfectacionPermitidaEnRegimen(RegimenTributario.NRUS, "40")).toBe(false);
    expect(esAfectacionPermitidaEnRegimen(RegimenTributario.NRUS, "20")).toBe(true);
    expect(esAfectacionPermitidaEnRegimen(RegimenTributario.NRUS, "30")).toBe(true);
  });

  it("genera series correctas por régimen (sin F001 en NRUS, con BC01/BD01 en todos)", () => {
    const seriesNrus = seriesPorDefectoParaRegimen(RegimenTributario.NRUS).map((s) => s.serie);
    expect(seriesNrus).toEqual(["B001", "BC01", "BD01", "T001"]);

    const seriesRmt = seriesPorDefectoParaRegimen(RegimenTributario.RMT).map((s) => s.serie);
    expect(seriesRmt).toContain("F001");
    expect(seriesRmt).toContain("B001");
    expect(seriesRmt).toContain("FC01");
    expect(seriesRmt).toContain("BC01");
    expect(seriesRmt).toContain("FD01");
    expect(seriesRmt).toContain("BD01");
    expect(seriesRmt).toContain("T001");
  });

  it("calcula cuota fija NRUS Categoría 1 (S/ 20), Categoría 2 (S/ 50) y alerta sobre S/ 8,000", () => {
    const cat1 = calcularTributosMensuales({
      regimen: RegimenTributario.NRUS,
      categoriaNrus: 1,
      ingresosNetosMes: 3200,
      totalBrutoMes: 3200,
      igvDebitoFiscalMes: 0,
      ingresosAcumuladosAnio: 12000,
    });
    expect(cat1.cuotaNrus).toBe(NRUS_CAT1_CUOTA);
    expect(cat1.categoriaNrusSugerida).toBe(1);
    expect(cat1.igvDebitoFiscal).toBe(0);
    expect(cat1.totalTributosEstimados).toBe(20);

    const cat2 = calcularTributosMensuales({
      regimen: RegimenTributario.NRUS,
      categoriaNrus: 1,
      ingresosNetosMes: 6500,
      totalBrutoMes: 6500,
      igvDebitoFiscalMes: 0,
      ingresosAcumuladosAnio: 25000,
    });
    expect(cat2.cuotaNrus).toBe(NRUS_CAT2_CUOTA);
    expect(cat2.categoriaNrusSugerida).toBe(2);
    expect(cat2.alertas.some((a) => a.nivel === "warning")).toBe(true);

    const excedido = calcularTributosMensuales({
      regimen: RegimenTributario.NRUS,
      categoriaNrus: 2,
      ingresosNetosMes: 9000,
      totalBrutoMes: 9000,
      igvDebitoFiscalMes: 0,
      ingresosAcumuladosAnio: 98000,
    });
    expect(excedido.alertas.filter((a) => a.nivel === "danger").length).toBeGreaterThanOrEqual(2);
  });

  it("calcula RER (1.5% IR definitivo + 18% IGV) y alerta al superar S/ 525,000", () => {
    const rer = calcularTributosMensuales({
      regimen: RegimenTributario.RER,
      ingresosNetosMes: 10000,
      totalBrutoMes: 11800,
      igvDebitoFiscalMes: 1800,
      ingresosAcumuladosAnio: RER_TOPE_ANUAL + 1,
    });
    expect(rer.impuestoRentaMensual).toBe(150);
    expect(rer.igvDebitoFiscal).toBe(1800);
    expect(rer.totalTributosEstimados).toBe(1950);
    expect(rer.alertas.some((a) => a.nivel === "danger")).toBe(true);
  });

  it("calcula RMT (1% <= 300 UIT y 1.5% o coeficiente > 300 UIT) y alerta sobre 1,700 UIT", () => {
    const tramo1 = calcularTributosMensuales({
      regimen: RegimenTributario.RMT,
      ingresosNetosMes: 20000,
      totalBrutoMes: 23600,
      igvDebitoFiscalMes: 3600,
      ingresosAcumuladosAnio: 100000,
    });
    expect(tramo1.tasaRentaAplicada).toBe(0.01);
    expect(tramo1.impuestoRentaMensual).toBe(200);
    expect(tramo1.totalTributosEstimados).toBe(3800);

    const tramo2 = calcularTributosMensuales({
      regimen: RegimenTributario.RMT,
      coeficienteRenta: 0.02,
      ingresosNetosMes: 20000,
      totalBrutoMes: 23600,
      igvDebitoFiscalMes: 3600,
      ingresosAcumuladosAnio: RMT_TRAMO_1_SOLES + 100,
    });
    expect(tramo2.tasaRentaAplicada).toBe(0.02);
    expect(tramo2.impuestoRentaMensual).toBe(400);

    const excede1700 = calcularTributosMensuales({
      regimen: RegimenTributario.RMT,
      ingresosNetosMes: 10000,
      totalBrutoMes: 11800,
      igvDebitoFiscalMes: 1800,
      ingresosAcumuladosAnio: RMT_TOPE_ANUAL_SOLES + 500,
    });
    expect(excede1700.alertas.some((a) => a.nivel === "danger")).toBe(true);
  });

  it("calcula Régimen General (1.5% base o coeficiente mayor)", () => {
    const rgBase = calcularTributosMensuales({
      regimen: RegimenTributario.RG,
      ingresosNetosMes: 10000,
      totalBrutoMes: 11800,
      igvDebitoFiscalMes: 1800,
      ingresosAcumuladosAnio: 1000000,
    });
    expect(rgBase.tasaRentaAplicada).toBe(0.015);
    expect(rgBase.impuestoRentaMensual).toBe(150);
    expect(rgBase.porcentajeTopeAnual).toBeNull();

    const rgCoef = calcularTributosMensuales({
      regimen: RegimenTributario.RG,
      coeficienteRenta: 0.025,
      ingresosNetosMes: 10000,
      totalBrutoMes: 11800,
      igvDebitoFiscalMes: 1800,
      ingresosAcumuladosAnio: 1000000,
    });
    expect(rgCoef.tasaRentaAplicada).toBe(0.025);
    expect(rgCoef.impuestoRentaMensual).toBe(250);
  });
});
