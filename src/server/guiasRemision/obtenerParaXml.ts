import { prisma } from "@/server/db/client";
import type { GuiaRemisionXmlInput } from "@/server/sunat/ubl/guiaRemision";

// Mapea una GuiaRemision ya persistida (con sus items y su emisor) al DTO
// que espera el módulo UBL — mismo criterio que
// server/comprobantes/obtenerParaXml.ts.
export async function obtenerGuiaRemisionParaXml(guiaRemisionId: string): Promise<GuiaRemisionXmlInput> {
  const guia = await prisma.guiaRemision.findUniqueOrThrow({
    where: { id: guiaRemisionId },
    include: { emisor: true, items: { orderBy: { numeroItem: "asc" } } },
  });

  return {
    serie: guia.serie,
    correlativo: guia.correlativo,
    fechaEmision: guia.fechaEmision,
    emisor: { ruc: guia.emisor.ruc, razonSocial: guia.emisor.razonSocial },
    destinatario: {
      tipoDoc: guia.destinatarioTipoDoc,
      numDoc: guia.destinatarioNumDoc,
      razonSocial: guia.destinatarioRazonSocial,
    },
    motivoTraslado: guia.motivoTraslado,
    motivoTrasladoDescripcion: guia.motivoTrasladoDescripcion ?? undefined,
    modalidadTraslado: guia.modalidadTraslado,
    pesoBrutoTotal: guia.pesoBrutoTotal.toString(),
    pesoBrutoUnidadMedida: guia.pesoBrutoUnidadMedida,
    numeroBultos: guia.numeroBultos ?? undefined,
    fechaInicioTraslado: guia.fechaInicioTraslado,
    partida: { ubigeo: guia.partidaUbigeo, direccion: guia.partidaDireccion },
    llegada: { ubigeo: guia.llegadaUbigeo, direccion: guia.llegadaDireccion },
    transportista:
      guia.transportistaTipoDoc && guia.transportistaNumDoc && guia.transportistaRazonSocial
        ? {
            tipoDoc: guia.transportistaTipoDoc,
            numDoc: guia.transportistaNumDoc,
            razonSocial: guia.transportistaRazonSocial,
          }
        : undefined,
    vehiculo: guia.vehiculoPlaca ? { placa: guia.vehiculoPlaca } : undefined,
    conductor:
      guia.conductorTipoDoc && guia.conductorNumDoc && guia.conductorNombres
        ? { tipoDoc: guia.conductorTipoDoc, numDoc: guia.conductorNumDoc, nombres: guia.conductorNombres }
        : undefined,
    items: guia.items.map((item) => ({
      numeroItem: item.numeroItem,
      codigoProducto: item.codigoProducto ?? undefined,
      descripcion: item.descripcion,
      unidadMedida: item.unidadMedida,
      cantidad: item.cantidad.toString(),
    })),
  };
}
