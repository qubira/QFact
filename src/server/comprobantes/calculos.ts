import { Prisma } from "@/generated/prisma/client";
import {
  esGratuitaGravada,
  esOperacionExportacion,
  esOperacionExonerada,
  esOperacionGratuita,
  esOperacionGravada,
  esOperacionInafecta,
} from "@/server/sunat/catalogs/tipoAfectacionIgv";

export const IGV_RATE = new Prisma.Decimal("0.18");

export interface ItemInput {
  numeroItem: number;
  codigoProducto?: string;
  descripcion: string;
  unidadMedida: string;
  cantidad: number;
  valorUnitario: number;
  tipoAfectacionIgv: string;
}

export interface ItemCalculado {
  numeroItem: number;
  codigoProducto?: string;
  descripcion: string;
  unidadMedida: string;
  cantidad: Prisma.Decimal;
  valorUnitario: Prisma.Decimal;
  precioUnitario: Prisma.Decimal;
  tipoAfectacionIgv: string;
  igv: Prisma.Decimal;
  totalItem: Prisma.Decimal;
}

export interface DesgloseAfectacion {
  opGravadas: Prisma.Decimal;
  opExoneradas: Prisma.Decimal;
  opInafectas: Prisma.Decimal;
  opExportacion: Prisma.Decimal;
  opGratuitas: Prisma.Decimal;
}

export interface TotalesCalculados extends DesgloseAfectacion {
  items: ItemCalculado[];
  subtotal: Prisma.Decimal;
  igv: Prisma.Decimal;
  total: Prisma.Decimal;
}

export function calcularTotales(items: ItemInput[]): TotalesCalculados {
  let opGravadas = new Prisma.Decimal(0);
  let opExoneradas = new Prisma.Decimal(0);
  let opInafectas = new Prisma.Decimal(0);
  let opExportacion = new Prisma.Decimal(0);
  let opGratuitas = new Prisma.Decimal(0);
  let igvTotal = new Prisma.Decimal(0);

  const itemsCalculados = items.map((item): ItemCalculado => {
    // Mismas escalas que la base (3 decimales) y el XML (importe de línea a 2):
    // si se suman importes sin redondear, el total del documento puede no
    // coincidir con la suma de sus líneas por un céntimo.
    const cantidad = new Prisma.Decimal(item.cantidad).toDecimalPlaces(3);
    const valorUnitario = new Prisma.Decimal(item.valorUnitario).toDecimalPlaces(3);
    const codigo = item.tipoAfectacionIgv;
    const valorVenta = cantidad.mul(valorUnitario).toDecimalPlaces(2);

    if (esOperacionGratuita(codigo)) {
      const igvReferencial = esGratuitaGravada(codigo)
        ? valorVenta.mul(IGV_RATE).toDecimalPlaces(2)
        : new Prisma.Decimal(0);
      opGratuitas = opGratuitas.plus(valorVenta);

      return {
        numeroItem: item.numeroItem,
        codigoProducto: item.codigoProducto,
        descripcion: item.descripcion,
        unidadMedida: item.unidadMedida,
        cantidad,
        valorUnitario,
        precioUnitario: valorUnitario,
        tipoAfectacionIgv: codigo,
        igv: igvReferencial,
        totalItem: new Prisma.Decimal(0),
      };
    }

    const gravado = esOperacionGravada(codigo);
    const igvItem = gravado ? valorVenta.mul(IGV_RATE).toDecimalPlaces(2) : new Prisma.Decimal(0);
    const totalItem = valorVenta.plus(igvItem).toDecimalPlaces(2);
    const precioUnitario = gravado
      ? valorUnitario.mul(IGV_RATE.plus(1)).toDecimalPlaces(3)
      : valorUnitario;

    if (gravado) {
      opGravadas = opGravadas.plus(valorVenta);
      igvTotal = igvTotal.plus(igvItem);
    } else if (esOperacionExonerada(codigo)) {
      opExoneradas = opExoneradas.plus(valorVenta);
    } else if (esOperacionExportacion(codigo)) {
      opExportacion = opExportacion.plus(valorVenta);
    } else if (esOperacionInafecta(codigo)) {
      opInafectas = opInafectas.plus(valorVenta);
    } else {
      opInafectas = opInafectas.plus(valorVenta);
    }

    return {
      numeroItem: item.numeroItem,
      codigoProducto: item.codigoProducto,
      descripcion: item.descripcion,
      unidadMedida: item.unidadMedida,
      cantidad,
      valorUnitario,
      precioUnitario,
      tipoAfectacionIgv: codigo,
      igv: igvItem,
      totalItem,
    };
  });

  opGravadas = opGravadas.toDecimalPlaces(2);
  opExoneradas = opExoneradas.toDecimalPlaces(2);
  opInafectas = opInafectas.toDecimalPlaces(2);
  opExportacion = opExportacion.toDecimalPlaces(2);
  opGratuitas = opGratuitas.toDecimalPlaces(2);

  // Subtotal oneroso (las gratuitas no suman al importe a pagar por normativa SUNAT).
  const subtotal = opGravadas.plus(opExoneradas).plus(opInafectas).plus(opExportacion).toDecimalPlaces(2);
  igvTotal = igvTotal.toDecimalPlaces(2);
  const total = subtotal.plus(igvTotal);

  return {
    items: itemsCalculados,
    opGravadas,
    opExoneradas,
    opInafectas,
    opExportacion,
    opGratuitas,
    subtotal,
    igv: igvTotal,
    total,
  };
}

export function desglosarItemsPorAfectacion(
  items: Array<{ tipoAfectacionIgv: string; valorVenta: string | number }>,
): {
  opGravadas: number;
  opExoneradas: number;
  opInafectas: number;
  opExportacion: number;
  opGratuitas: number;
} {
  let opGravadas = 0;
  let opExoneradas = 0;
  let opInafectas = 0;
  let opExportacion = 0;
  let opGratuitas = 0;

  for (const item of items) {
    const monto = Number(item.valorVenta);
    if (esOperacionGratuita(item.tipoAfectacionIgv)) {
      opGratuitas += monto;
    } else if (esOperacionGravada(item.tipoAfectacionIgv)) {
      opGravadas += monto;
    } else if (esOperacionExonerada(item.tipoAfectacionIgv)) {
      opExoneradas += monto;
    } else if (esOperacionExportacion(item.tipoAfectacionIgv)) {
      opExportacion += monto;
    } else {
      opInafectas += monto;
    }
  }

  return {
    opGravadas: Math.round(opGravadas * 100) / 100,
    opExoneradas: Math.round(opExoneradas * 100) / 100,
    opInafectas: Math.round(opInafectas * 100) / 100,
    opExportacion: Math.round(opExportacion * 100) / 100,
    opGratuitas: Math.round(opGratuitas * 100) / 100,
  };
}
