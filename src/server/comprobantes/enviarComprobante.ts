import { prisma } from "@/server/db/client";
import { EstadoComprobante, AmbienteSunat, EstadoHomologacion } from "@/generated/prisma/client";
import { SunatSoapClient } from "@/server/sunat/soap/client";
import { parsearCdr, estadoDesdeCdr } from "@/server/sunat/soap/cdr";
import { SunatSoapFaultError } from "@/server/sunat/soap/respuesta";
import { descifrarSecretoUtf8 } from "@/server/tenants/crypto";
import { nombreArchivo } from "@/server/sunat/ubl";
import { env } from "@/lib/env";

// Caso de uso: envía un comprobante FIRMADO a SEE-SFS (billService#sendBill)
// y procesa el CDR de respuesta. Cubre los cuatro tipos de comprobante —
// Boleta incluida, confirmado que SEE-SFS la acepta por sendBill igual que
// Factura (no necesita el flujo de resumen diario). Ver server/sunat/soap/README.md.
export async function enviarComprobante(comprobanteId: string) {
  const comprobante = await prisma.comprobante.findUniqueOrThrow({
    where: { id: comprobanteId },
    include: { emisor: { include: { credencialSol: true, homologaciones: true } } },
  });

  if (comprobante.estado !== EstadoComprobante.FIRMADO) {
    throw new Error(
      `El comprobante ${comprobanteId} está en estado ${comprobante.estado}, no se puede enviar (se esperaba FIRMADO)`,
    );
  }
  if (!comprobante.xmlFirmado) {
    throw new Error(`El comprobante ${comprobanteId} no tiene XML firmado`);
  }

  // Gate de homologación: en Producción, ningún tipo de comprobante se envía
  // sin que SUNAT lo haya homologado antes en Beta.
  if (comprobante.emisor.ambienteSunat === AmbienteSunat.PRODUCCION) {
    const homologacion = comprobante.emisor.homologaciones.find(
      (h) => h.tipoComprobante === comprobante.tipoComprobante,
    );
    if (homologacion?.estado !== EstadoHomologacion.HOMOLOGADO) {
      throw new Error(
        `El emisor ${comprobante.emisorId} no tiene ${comprobante.tipoComprobante} homologado para Producción ` +
          `(estado actual: ${homologacion?.estado ?? "sin registro"}). Debe completar homologación en Beta primero.`,
      );
    }
  }

  const credencial = comprobante.emisor.credencialSol;
  if (!credencial) {
    throw new Error(`El emisor ${comprobante.emisorId} no tiene credenciales SOL registradas`);
  }

  const usuarioSol = descifrarSecretoUtf8(credencial.usuarioSolCifrado, credencial.keyVersion);
  const claveSol = descifrarSecretoUtf8(credencial.claveSolCifrada, credencial.keyVersion);

  const endpoint =
    comprobante.emisor.ambienteSunat === AmbienteSunat.BETA ? env.sunat.betaEndpoint : env.sunat.prodEndpoint;

  const client = new SunatSoapClient({
    endpoint,
    ruc: comprobante.emisor.ruc,
    usuarioSol,
    claveSol,
  });

  const nombre = nombreArchivo(
    comprobante.emisor.ruc,
    comprobante.tipoComprobante,
    comprobante.serie,
    comprobante.correlativo,
  );

  try {
    const cdrXml = await client.sendBill(nombre, comprobante.xmlFirmado);
    return await procesarCdr(comprobanteId, cdrXml);
  } catch (error) {
    if (error instanceof SunatSoapFaultError) {
      return prisma.$transaction(async (tx) => {
        const actualizado = await tx.comprobante.update({
          where: { id: comprobanteId },
          data: {
            estado: EstadoComprobante.RECHAZADO,
            cdrCodigoRespuesta: error.faultCode,
            cdrDescripcion: error.message,
          },
        });
        await tx.comprobanteEvento.create({
          data: {
            comprobanteId,
            estadoAnterior: EstadoComprobante.FIRMADO,
            estadoNuevo: EstadoComprobante.RECHAZADO,
            detalle: { origen: "envio-soap-fault", faultCode: error.faultCode, mensaje: error.message },
          },
        });
        return actualizado;
      });
    }
    // Error de red/infraestructura: el comprobante se queda en FIRMADO (el
    // correlativo ya está consumido) para poder reintentar el envío.
    throw error;
  }
}

async function procesarCdr(comprobanteId: string, cdrXml: string) {
  const cdr = parsearCdr(cdrXml);
  const estadoFinal = estadoDesdeCdr(cdr);

  return prisma.$transaction(async (tx) => {
    const actualizado = await tx.comprobante.update({
      where: { id: comprobanteId },
      data: {
        estado: estadoFinal,
        cdrXml: Buffer.from(cdrXml, "utf8"),
        cdrCodigoRespuesta: cdr.codigoRespuesta,
        cdrDescripcion: cdr.descripcion,
      },
    });

    await tx.comprobanteEvento.createMany({
      data: [
        {
          comprobanteId,
          estadoAnterior: EstadoComprobante.FIRMADO,
          estadoNuevo: EstadoComprobante.ENVIADO,
          detalle: { origen: "envio-soap" },
        },
        {
          comprobanteId,
          estadoAnterior: EstadoComprobante.ENVIADO,
          estadoNuevo: estadoFinal,
          detalle: {
            origen: "cdr",
            codigoRespuesta: cdr.codigoRespuesta,
            descripcion: cdr.descripcion,
            notas: cdr.notas,
          },
        },
      ],
    });

    return actualizado;
  });
}
