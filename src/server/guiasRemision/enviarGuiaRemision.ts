import { prisma } from "@/server/db/client";
import { EstadoComprobante, AmbienteSunat, EstadoHomologacion, TipoComprobante } from "@/generated/prisma/client";
import { SunatSoapClient } from "@/server/sunat/soap/client";
import { parsearCdr, estadoDesdeCdr } from "@/server/sunat/soap/cdr";
import { SunatSoapFaultError } from "@/server/sunat/soap/respuesta";
import { descifrarSecretoUtf8 } from "@/server/tenants/crypto";
import { nombreArchivo } from "@/server/sunat/ubl";
import { env } from "@/lib/env";

// Mismo flujo que server/comprobantes/enviarComprobante.ts (claim atómico,
// gate de homologación, revertir a FIRMADO en error de red vs RECHAZADO en
// SOAP Fault) pero apuntando al billService de Guía de Remisión, que es un
// endpoint distinto al de Factura/Boleta/NC/ND aunque comparte el mismo
// protocolo SOAP — ver server/sunat/ubl/guiaRemision.ts para la advertencia
// sobre validación pendiente contra Beta real.
export async function enviarGuiaRemision(guiaRemisionId: string) {
  const guia = await prisma.guiaRemision.findUniqueOrThrow({
    where: { id: guiaRemisionId },
    include: { emisor: { include: { credencialSol: true, homologaciones: true } } },
  });

  if (guia.estado !== EstadoComprobante.FIRMADO) {
    throw new Error(`La guía ${guiaRemisionId} está en estado ${guia.estado}, no se puede enviar (se esperaba FIRMADO)`);
  }
  if (!guia.xmlFirmado) {
    throw new Error(`La guía ${guiaRemisionId} no tiene XML firmado`);
  }

  if (guia.emisor.ambienteSunat === AmbienteSunat.PRODUCCION) {
    const homologacion = guia.emisor.homologaciones.find(
      (h) => h.tipoComprobante === TipoComprobante.GUIA_REMISION_REMITENTE,
    );
    if (homologacion?.estado !== EstadoHomologacion.HOMOLOGADO) {
      throw new Error(
        `El emisor ${guia.emisorId} no tiene Guía de Remisión Remitente homologada para Producción ` +
          `(estado actual: ${homologacion?.estado ?? "sin registro"}). Debe completar homologación en Beta primero.`,
      );
    }
  }

  const credencial = guia.emisor.credencialSol;
  if (!credencial) {
    throw new Error(`El emisor ${guia.emisorId} no tiene credenciales SOL registradas`);
  }

  const { count } = await prisma.guiaRemision.updateMany({
    where: { id: guiaRemisionId, estado: EstadoComprobante.FIRMADO },
    data: { estado: EstadoComprobante.ENVIADO },
  });
  if (count === 0) {
    throw new Error(`La guía ${guiaRemisionId} ya está siendo enviada (o ya no está en FIRMADO)`);
  }
  await prisma.guiaRemisionEvento.create({
    data: {
      guiaRemisionId,
      estadoAnterior: EstadoComprobante.FIRMADO,
      estadoNuevo: EstadoComprobante.ENVIADO,
      detalle: { origen: "envio-soap-claim" },
    },
  });

  const usuarioSol = descifrarSecretoUtf8(credencial.usuarioSolCifrado, credencial.keyVersion);
  const claveSol = descifrarSecretoUtf8(credencial.claveSolCifrada, credencial.keyVersion);

  const endpoint = guia.emisor.ambienteSunat === AmbienteSunat.BETA ? env.sunat.greBetaEndpoint : env.sunat.greProdEndpoint;

  const client = new SunatSoapClient({ endpoint, ruc: guia.emisor.ruc, usuarioSol, claveSol });

  const nombre = nombreArchivo(guia.emisor.ruc, TipoComprobante.GUIA_REMISION_REMITENTE, guia.serie, guia.correlativo);

  try {
    const cdrXml = await client.sendBill(nombre, guia.xmlFirmado);
    return await procesarCdr(guiaRemisionId, cdrXml);
  } catch (error) {
    if (error instanceof SunatSoapFaultError) {
      return prisma.$transaction(async (tx) => {
        const actualizado = await tx.guiaRemision.update({
          where: { id: guiaRemisionId },
          data: {
            estado: EstadoComprobante.RECHAZADO,
            cdrCodigoRespuesta: error.faultCode,
            cdrDescripcion: error.message,
          },
        });
        await tx.guiaRemisionEvento.create({
          data: {
            guiaRemisionId,
            estadoAnterior: EstadoComprobante.ENVIADO,
            estadoNuevo: EstadoComprobante.RECHAZADO,
            detalle: { origen: "envio-soap-fault", faultCode: error.faultCode, mensaje: error.message },
          },
        });
        return actualizado;
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.guiaRemision.update({ where: { id: guiaRemisionId }, data: { estado: EstadoComprobante.FIRMADO } });
      await tx.guiaRemisionEvento.create({
        data: {
          guiaRemisionId,
          estadoAnterior: EstadoComprobante.ENVIADO,
          estadoNuevo: EstadoComprobante.FIRMADO,
          detalle: { origen: "envio-error-red", mensaje: error instanceof Error ? error.message : String(error) },
        },
      });
    });
    throw error;
  }
}

async function procesarCdr(guiaRemisionId: string, cdrXml: string) {
  const cdr = parsearCdr(cdrXml);
  const estadoFinal = estadoDesdeCdr(cdr);

  return prisma.$transaction(async (tx) => {
    const actualizado = await tx.guiaRemision.update({
      where: { id: guiaRemisionId },
      data: {
        estado: estadoFinal,
        cdrXml: Buffer.from(cdrXml, "utf8"),
        cdrCodigoRespuesta: cdr.codigoRespuesta,
        cdrDescripcion: cdr.descripcion,
      },
    });

    await tx.guiaRemisionEvento.create({
      data: {
        guiaRemisionId,
        estadoAnterior: EstadoComprobante.ENVIADO,
        estadoNuevo: estadoFinal,
        detalle: { origen: "cdr", codigoRespuesta: cdr.codigoRespuesta, descripcion: cdr.descripcion, notas: cdr.notas },
      },
    });

    return actualizado;
  });
}
