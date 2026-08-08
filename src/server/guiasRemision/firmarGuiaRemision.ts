import { prisma } from "@/server/db/client";
import { EstadoComprobante } from "@/generated/prisma/client";
import { obtenerGuiaRemisionParaXml } from "./obtenerParaXml";
import { construirXmlGuiaRemision } from "@/server/sunat/ubl/guiaRemision";
import { obtenerCertificadoParaFirma } from "@/server/tenants/certificados";
import { firmarXml, extraerDigestValue } from "@/server/sunat/signing/signer";

// Mismo flujo y mismo guard atómico que server/comprobantes/firmarComprobante.ts.
export async function firmarGuiaRemision(guiaRemisionId: string) {
  const guia = await prisma.guiaRemision.findUniqueOrThrow({ where: { id: guiaRemisionId } });

  if (guia.estado !== EstadoComprobante.BORRADOR) {
    throw new Error(`La guía ${guiaRemisionId} está en estado ${guia.estado}, no se puede firmar (se esperaba BORRADOR)`);
  }

  const datosXml = await obtenerGuiaRemisionParaXml(guiaRemisionId);
  const xmlSinFirmar = construirXmlGuiaRemision(datosXml);

  const certificado = await obtenerCertificadoParaFirma(guia.emisorId);
  const xmlFirmado = firmarXml(xmlSinFirmar, certificado.privateKeyPem, certificado.certificatePem);
  const hashDigest = extraerDigestValue(xmlFirmado);

  return prisma.$transaction(async (tx) => {
    const { count } = await tx.guiaRemision.updateMany({
      where: { id: guiaRemisionId, estado: EstadoComprobante.BORRADOR },
      data: { xmlFirmado, hashDigest, estado: EstadoComprobante.FIRMADO },
    });
    if (count === 0) {
      throw new Error(`La guía ${guiaRemisionId} ya no está en BORRADOR — probablemente otro proceso la firmó en paralelo`);
    }

    await tx.guiaRemisionEvento.create({
      data: {
        guiaRemisionId,
        estadoAnterior: EstadoComprobante.BORRADOR,
        estadoNuevo: EstadoComprobante.FIRMADO,
        detalle: { origen: "firma", hashDigest },
      },
    });

    return tx.guiaRemision.findUniqueOrThrow({ where: { id: guiaRemisionId } });
  });
}
