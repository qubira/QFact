import { EstadoComprobante, RegimenTributario, TipoComprobante } from "@/generated/prisma/client";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { prisma } from "@/server/db/client";
import { desglosarItemsPorAfectacion } from "@/server/comprobantes/calculos";
import { CODIGO_TIPO_DOCUMENTO } from "@/server/sunat/catalogs/catalogo01";
import { esOperacionGratuita } from "@/server/sunat/catalogs/tipoAfectacionIgv";
import {
  calcularTributosMensuales,
  REGIMENES_TRIBUTARIOS,
  type ResultadoTributosMensuales,
} from "@/server/sunat/regimenes";

// Límites de mes en hora Perú (UTC-5 fijo, sin horario de verano).
function rangoMesPeru(anio: number, mes: number): { inicio: Date; fin: Date } {
  const mesPad = String(mes).padStart(2, "0");
  const inicio = new Date(`${anio}-${mesPad}-01T00:00:00-05:00`);
  const siguienteAnio = mes === 12 ? anio + 1 : anio;
  const siguienteMes = mes === 12 ? 1 : mes + 1;
  const fin = new Date(`${siguienteAnio}-${String(siguienteMes).padStart(2, "0")}-01T00:00:00-05:00`);
  return { inicio, fin };
}

export interface FilaRegistroVentas {
  id: string;
  fechaEmision: Date;
  tipoComprobante: TipoComprobante;
  codigoTipoDoc: string;
  serie: string;
  correlativo: number;
  clienteTipoDoc: string;
  clienteNumDoc: string;
  clienteRazonSocial: string;
  moneda: string;
  condicionPago: string;
  opGravadas: number;
  opExoneradas: number;
  opInafectas: number;
  opExportacion: number;
  opGratuitas: number;
  igv: number;
  total: number;
  estado: EstadoComprobante;
}

export interface ReporteTributarioMensual {
  anio: number;
  mes: number;
  emisor: {
    id: string;
    ruc: string;
    razonSocial: string;
    regimenTributario: RegimenTributario;
    categoriaNrus: number | null;
    coeficienteRenta: number | null;
  };
  conteoPorTipo: {
    facturas: number;
    boletas: number;
    notasCredito: number;
    notasDebito: number;
  };
  resumenPen: {
    opGravadas: number;
    opExoneradas: number;
    opInafectas: number;
    opExportacion: number;
    opGratuitas: number;
    ingresosNetosMes: number;
    igvDebitoFiscalMes: number;
    totalBrutoMes: number;
    ingresosAcumuladosAnio: number;
  };
  resumenUsd: {
    cantidad: number;
    totalBruto: number;
  };
  tributos: ResultadoTributosMensuales;
  filas: FilaRegistroVentas[];
}

function redondear2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function obtenerReporteTributarioMensual(
  emisorId: string,
  anio: number,
  mes: number,
): Promise<ReporteTributarioMensual> {
  const emisor = await prisma.emisor.findUniqueOrThrow({
    where: { id: emisorId },
    select: {
      id: true,
      ruc: true,
      razonSocial: true,
      regimenTributario: true,
      categoriaNrus: true,
      coeficienteRenta: true,
    },
  });

  const inicioAnio = new Date(`${anio}-01-01T00:00:00-05:00`);
  const { inicio: inicioMes, fin: finMes } = rangoMesPeru(anio, mes);

  // Traemos todos los comprobantes válidos desde inicio del año hasta el fin del mes consultado
  // para poder calcular los acumulados anuales (topes NRUS S/ 96k, RER S/ 525k, RMT 300/1700 UIT).
  const comprobantesAnio = await prisma.comprobante.findMany({
    where: {
      emisorId,
      fechaEmision: { gte: inicioAnio, lt: finMes },
      estado: { in: [EstadoComprobante.ACEPTADO, EstadoComprobante.OBSERVADO] },
    },
    include: { items: true },
    orderBy: [{ fechaEmision: "asc" }, { correlativo: "asc" }],
  });

  let ingresosAcumuladosAnio = 0;
  let opGravadas = 0;
  let opExoneradas = 0;
  let opInafectas = 0;
  let opExportacion = 0;
  let opGratuitas = 0;
  let igvDebitoFiscalMes = 0;
  let totalBrutoMes = 0;

  let usdCantidad = 0;
  let usdTotal = 0;

  const conteoPorTipo = {
    facturas: 0,
    boletas: 0,
    notasCredito: 0,
    notasDebito: 0,
  };

  const filas: FilaRegistroVentas[] = [];

  for (const c of comprobantesAnio) {
    const signo = c.tipoComprobante === TipoComprobante.NOTA_CREDITO ? -1 : 1;
    const subtotalNum = Number(c.subtotal);
    const igvNum = Number(c.igv);
    const totalNum = Number(c.total);

    if (c.moneda === "PEN") {
      ingresosAcumuladosAnio += signo * subtotalNum;
    }

    if (c.fechaEmision >= inicioMes && c.fechaEmision < finMes) {
      if (c.tipoComprobante === TipoComprobante.FACTURA) conteoPorTipo.facturas++;
      else if (c.tipoComprobante === TipoComprobante.BOLETA) conteoPorTipo.boletas++;
      else if (c.tipoComprobante === TipoComprobante.NOTA_CREDITO) conteoPorTipo.notasCredito++;
      else if (c.tipoComprobante === TipoComprobante.NOTA_DEBITO) conteoPorTipo.notasDebito++;

      const itemsConValorVenta = c.items.map((item) => ({
        tipoAfectacionIgv: item.tipoAfectacionIgv,
        valorVenta: esOperacionGratuita(item.tipoAfectacionIgv)
          ? item.cantidad.mul(item.valorUnitario).toDecimalPlaces(2).toString()
          : item.totalItem.minus(item.igv).toString(),
      }));
      const desglose = desglosarItemsPorAfectacion(itemsConValorVenta);

      if (c.moneda === "PEN") {
        opGravadas += signo * desglose.opGravadas;
        opExoneradas += signo * desglose.opExoneradas;
        opInafectas += signo * desglose.opInafectas;
        opExportacion += signo * desglose.opExportacion;
        opGratuitas += signo * desglose.opGratuitas;
        igvDebitoFiscalMes += signo * igvNum;
        totalBrutoMes += signo * totalNum;
      } else if (c.moneda === "USD") {
        usdCantidad++;
        usdTotal += signo * totalNum;
      }

      filas.push({
        id: c.id,
        fechaEmision: c.fechaEmision,
        tipoComprobante: c.tipoComprobante,
        codigoTipoDoc: CODIGO_TIPO_DOCUMENTO[c.tipoComprobante],
        serie: c.serie,
        correlativo: c.correlativo,
        clienteTipoDoc: c.clienteTipoDoc,
        clienteNumDoc: c.clienteNumDoc,
        clienteRazonSocial: c.clienteRazonSocial,
        moneda: c.moneda,
        condicionPago: c.condicionPago,
        opGravadas: redondear2(signo * desglose.opGravadas),
        opExoneradas: redondear2(signo * desglose.opExoneradas),
        opInafectas: redondear2(signo * desglose.opInafectas),
        opExportacion: redondear2(signo * desglose.opExportacion),
        opGratuitas: redondear2(signo * desglose.opGratuitas),
        igv: redondear2(signo * igvNum),
        total: redondear2(signo * totalNum),
        estado: c.estado,
      });
    }
  }

  const ingresosNetosMes = redondear2(opGravadas + opExoneradas + opInafectas + opExportacion);
  const coeficienteNum = emisor.coeficienteRenta ? Number(emisor.coeficienteRenta) : null;

  const tributos = calcularTributosMensuales({
    regimen: emisor.regimenTributario,
    categoriaNrus: emisor.categoriaNrus,
    coeficienteRenta: coeficienteNum,
    ingresosNetosMes,
    totalBrutoMes: redondear2(totalBrutoMes),
    igvDebitoFiscalMes: redondear2(igvDebitoFiscalMes),
    ingresosAcumuladosAnio: redondear2(ingresosAcumuladosAnio),
  });

  if (usdCantidad > 0) {
    tributos.alertas.push({
      nivel: "info",
      mensaje: `Tienes ${usdCantidad} comprobante(s) en USD (neto USD ${redondear2(usdTotal).toFixed(2)}) este mes. Para declarar en SUNAT conviértelos con el tipo de cambio venta SBS de la fecha de emisión.`,
    });
  }

  return {
    anio,
    mes,
    emisor: {
      id: emisor.id,
      ruc: emisor.ruc,
      razonSocial: emisor.razonSocial,
      regimenTributario: emisor.regimenTributario,
      categoriaNrus: emisor.categoriaNrus,
      coeficienteRenta: coeficienteNum,
    },
    conteoPorTipo,
    resumenPen: {
      opGravadas: redondear2(opGravadas),
      opExoneradas: redondear2(opExoneradas),
      opInafectas: redondear2(opInafectas),
      opExportacion: redondear2(opExportacion),
      opGratuitas: redondear2(opGratuitas),
      ingresosNetosMes,
      igvDebitoFiscalMes: redondear2(igvDebitoFiscalMes),
      totalBrutoMes: redondear2(totalBrutoMes),
      ingresosAcumuladosAnio: redondear2(ingresosAcumuladosAnio),
    },
    resumenUsd: {
      cantidad: usdCantidad,
      totalBruto: redondear2(usdTotal),
    },
    tributos,
    filas,
  };
}

function escaparCsv(valor: string | number): string {
  let texto = String(valor);
  // Un cliente llamado "=HYPERLINK(...)" se ejecutaría como fórmula al abrir el
  // CSV en Excel. Los montos negativos son números, no texto: quedan igual.
  if (/^[=+\-@\t\r]/.test(texto) && !/^-?\d+(\.\d+)?$/.test(texto) && texto !== "-") {
    texto = `'${texto}`;
  }
  if (texto.includes(",") || texto.includes('"') || texto.includes("\n")) {
    return `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}

export function generarCsvRegistroVentas(reporte: ReporteTributarioMensual): string {
  const cabecera = [
    "Periodo",
    "RUC Emisor",
    "Regimen",
    "Fecha Emision",
    "Tipo Doc",
    "Serie",
    "Correlativo",
    "Tipo Doc Cliente",
    "Num Doc Cliente",
    "Razon Social Cliente",
    "Moneda",
    "Forma Pago",
    "Op. Gravada",
    "Op. Exonerada",
    "Op. Inafecta",
    "Op. Exportacion",
    "Op. Gratuita",
    "IGV",
    "Importe Total",
    "Estado",
  ];

  const periodo = `${reporte.anio}${String(reporte.mes).padStart(2, "0")}`;
  const regimenCorto = REGIMENES_TRIBUTARIOS[reporte.emisor.regimenTributario].nombreCorto;

  const lineas = [
    cabecera.join(","),
    ...reporte.filas.map((f) =>
      [
        periodo,
        reporte.emisor.ruc,
        regimenCorto,
        formatearFechaPeru(f.fechaEmision),
        f.codigoTipoDoc,
        f.serie,
        f.correlativo,
        f.clienteTipoDoc,
        f.clienteNumDoc,
        f.clienteRazonSocial,
        f.moneda,
        f.condicionPago,
        f.opGravadas.toFixed(2),
        f.opExoneradas.toFixed(2),
        f.opInafectas.toFixed(2),
        f.opExportacion.toFixed(2),
        f.opGratuitas.toFixed(2),
        f.igv.toFixed(2),
        f.total.toFixed(2),
        f.estado,
      ]
        .map(escaparCsv)
        .join(","),
    ),
  ];

  // UTF-8 BOM para que Excel en Windows abra tildes/ñ correctamente.
  return "\uFEFF" + lineas.join("\r\n");
}
