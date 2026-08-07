import { prisma } from "@/server/db/client";
import { EstadoComprobante } from "@/generated/prisma/client";
import { obtenerComprobanteParaXml } from "./obtenerParaXml";
import { generarXmlComprobante } from "@/server/sunat/ubl";
import { obtenerCertificadoParaFirma } from "@/server/tenants/certificados";
import { firmarXml, extraerDigestValue } from "@/server/sunat/signing/signer";

// Caso de uso: genera el XML UBL del comprobante, lo firma con el
// certificado activo del emisor y pasa el comprobante a estado FIRMADO.
// Requiere que el comprobante esté en BORRADOR (no se puede re-firmar algo
// ya enviado a SUNAT).
export async function firmarComprobante(comprobanteId: string) {
  const comprobante = await prisma.comprobante.findUniqueOrThrow({ where: { id: comprobanteId } });

  if (comprobante.estado !== EstadoComprobante.BORRADOR) {
    throw new Error(
      `El comprobante ${comprobanteId} está en estado ${comprobante.estado}, no se puede firmar (se esperaba BORRADOR)`,
    );
  }

  const datosXml = await obtenerComprobanteParaXml(comprobanteId);
  const xmlSinFirmar = generarXmlComprobante(datosXml);

  const certificado = await obtenerCertificadoParaFirma(comprobante.emisorId);
  const xmlFirmado = firmarXml(xmlSinFirmar, certificado.privateKeyPem, certificado.certificatePem);
  const hashDigest = extraerDigestValue(xmlFirmado);

  return prisma.$transaction(async (tx) => {
    // Guard atómico: updateMany con estado=BORRADOR en el where hace que la
    // transición sea todo-o-nada incluso si dos llamadas a firmarComprobante
    // para el mismo id corren casi al mismo tiempo (doble clic, dos
    // pestañas) — la segunda encuentra count=0 en vez de pisar la firma de
    // la primera o firmar el documento dos veces.
    const { count } = await tx.comprobante.updateMany({
      where: { id: comprobanteId, estado: EstadoComprobante.BORRADOR },
      data: {
        xmlFirmado,
        hashDigest,
        estado: EstadoComprobante.FIRMADO,
      },
    });
    if (count === 0) {
      throw new Error(
        `El comprobante ${comprobanteId} ya no está en BORRADOR — probablemente otro proceso lo firmó en paralelo`,
      );
    }

    await tx.comprobanteEvento.create({
      data: {
        comprobanteId,
        estadoAnterior: EstadoComprobante.BORRADOR,
        estadoNuevo: EstadoComprobante.FIRMADO,
        detalle: { origen: "firma", hashDigest },
      },
    });

    return tx.comprobante.findUniqueOrThrow({ where: { id: comprobanteId } });
  });
}
