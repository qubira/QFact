import { Prisma } from "@/generated/prisma/client";
import { esOperacionGravada } from "@/server/sunat/catalogs/tipoAfectacionIgv";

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

export interface TotalesCalculados {
  items: ItemCalculado[];
  subtotal: Prisma.Decimal;
  igv: Prisma.Decimal;
  total: Prisma.Decimal;
}

export function calcularTotales(items: ItemInput[]): TotalesCalculados {
  let subtotal = new Prisma.Decimal(0);
  let igvTotal = new Prisma.Decimal(0);

  const itemsCalculados = items.map((item): ItemCalculado => {
    const cantidad = new Prisma.Decimal(item.cantidad);
    const valorUnitario = new Prisma.Decimal(item.valorUnitario);
    const gravado = esOperacionGravada(item.tipoAfectacionIgv);

    const valorVenta = cantidad.mul(valorUnitario);
    const igvItem = gravado ? valorVenta.mul(IGV_RATE).toDecimalPlaces(2) : new Prisma.Decimal(0);
    const totalItem = valorVenta.plus(igvItem).toDecimalPlaces(2);
    const precioUnitario = gravado
      ? valorUnitario.mul(IGV_RATE.plus(1)).toDecimalPlaces(3)
      : valorUnitario;

    subtotal = subtotal.plus(valorVenta);
    igvTotal = igvTotal.plus(igvItem);

    return {
      numeroItem: item.numeroItem,
      codigoProducto: item.codigoProducto,
      descripcion: item.descripcion,
      unidadMedida: item.unidadMedida,
      cantidad,
      valorUnitario,
      precioUnitario,
      tipoAfectacionIgv: item.tipoAfectacionIgv,
      igv: igvItem,
      totalItem,
    };
  });

  subtotal = subtotal.toDecimalPlaces(2);
  igvTotal = igvTotal.toDecimalPlaces(2);
  const total = subtotal.plus(igvTotal);

  return { items: itemsCalculados, subtotal, igv: igvTotal, total };
}
