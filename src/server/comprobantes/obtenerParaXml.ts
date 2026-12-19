import { prisma } from "@/server/db/client";
import { TipoComprobante } from "@/generated/prisma/client";
import type { ComprobanteXmlInput, CuotaPago } from "@/server/sunat/ubl";
import { DESCRIPCION_MOTIVO_NOTA_CREDITO } from "@/server/sunat/catalogs/catalogo09";
import { DESCRIPCION_MOTIVO_NOTA_DEBITO } from "@/server/sunat/catalogs/catalogo10";
import { esOperacionGratuita } from "@/server/sunat/catalogs/tipoAfectacionIgv";

// Mapea un Comprobante ya persistido (con sus items y su emisor) al DTO que
// espera el módulo UBL. Vive acá, no en server/sunat/ubl, porque es el único
// punto del proyecto que conoce tanto Prisma como el formato del XML.
export async function obtenerComprobanteParaXml(comprobanteId: string): Promise<ComprobanteXmlInput> {
  const comprobante = await prisma.comprobante.findUniqueOrThrow({
    where: { id: comprobanteId },
    include: {
      emisor: true,
      items: { orderBy: { numeroItem: "asc" } },
      documentoReferencia: true,
    },
  });

  // motivoNota guarda el código del catálogo 09/10 (no la descripción libre);
  // la descripción se resuelve acá para armar cbc:Description.
  const motivoCodigo = comprobante.motivoNota ?? undefined;
  const motivoDescripcion =
    motivoCodigo &&
    (comprobante.tipoComprobante === TipoComprobante.NOTA_CREDITO
      ? DESCRIPCION_MOTIVO_NOTA_CREDITO[motivoCodigo]
      : DESCRIPCION_MOTIVO_NOTA_DEBITO[motivoCodigo]);

  const condicionPago = comprobante.condicionPago === "Credito" ? "Credito" : "Contado";
  const cuotas = Array.isArray(comprobante.cuotas) ? (comprobante.cuotas as CuotaPago[]) : undefined;

  return {
    tipoComprobante: comprobante.tipoComprobante as ComprobanteXmlInput["tipoComprobante"],
    serie: comprobante.serie,
    correlativo: comprobante.correlativo,
    fechaEmision: comprobante.fechaEmision,
    moneda: comprobante.moneda,
    emisor: {
      ruc: comprobante.emisor.ruc,
      razonSocial: comprobante.emisor.razonSocial,
      nombreComercial: comprobante.emisor.nombreComercial ?? undefined,
      ubigeo: comprobante.emisor.ubigeo,
      direccion: comprobante.emisor.direccion,
      regimenTributario: comprobante.emisor.regimenTributario,
    },
    cliente: {
      tipoDoc: comprobante.clienteTipoDoc,
      numDoc: comprobante.clienteNumDoc,
      razonSocial: comprobante.clienteRazonSocial,
    },
    items: comprobante.items.map((item) => {
      const gratuita = esOperacionGratuita(item.tipoAfectacionIgv);
      return {
        numeroItem: item.numeroItem,
        codigoProducto: item.codigoProducto ?? undefined,
        descripcion: item.descripcion,
        unidadMedida: item.unidadMedida,
        cantidad: item.cantidad.toString(),
        valorUnitario: item.valorUnitario.toString(),
        valorVenta: gratuita
          ? item.cantidad.mul(item.valorUnitario).toDecimalPlaces(2).toString()
          : item.totalItem.minus(item.igv).toString(),
        precioUnitario: item.precioUnitario.toString(),
        tipoAfectacionIgv: item.tipoAfectacionIgv,
        igv: item.igv.toString(),
        totalItem: item.totalItem.toString(),
      };
    }),
    subtotal: comprobante.subtotal.toString(),
    igv: comprobante.igv.toString(),
    total: comprobante.total.toString(),
    condicionPago,
    cuotas,
    documentoReferencia: comprobante.documentoReferencia
      ? {
          tipoComprobante: comprobante.documentoReferencia.tipoComprobante,
          serie: comprobante.documentoReferencia.serie,
          correlativo: comprobante.documentoReferencia.correlativo,
        }
      : undefined,
    motivoCodigo,
    motivoDescripcion: motivoDescripcion || undefined,
  };
}
