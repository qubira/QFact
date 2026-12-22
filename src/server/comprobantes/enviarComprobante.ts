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

  // Claim atómico: pasa a ENVIADO ANTES de llamar a SUNAT. Si dos llamadas a
  // enviarComprobante para el mismo id corren casi al mismo tiempo (doble
  // clic en "reintentar", dos pestañas), la segunda ve count=0 acá y corta
  // sin tocar la red — nunca llegamos a mandar el mismo XML dos veces.
  const { count } = await prisma.comprobante.updateMany({
    where: { id: comprobanteId, estado: EstadoComprobante.FIRMADO },
    data: { estado: EstadoComprobante.ENVIADO },
  });
  if (count === 0) {
    throw new Error(`El comprobante ${comprobanteId} ya está siendo enviado (o ya no está en FIRMADO)`);
  }
  await prisma.comprobanteEvento.create({
    data: {
      comprobanteId,
      estadoAnterior: EstadoComprobante.FIRMADO,
      estadoNuevo: EstadoComprobante.ENVIADO,
      detalle: { origen: "envio-soap-claim" },
    },
  });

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
    if (error instanceof SunatSoapFaultError && !error.esReintentable) {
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
            estadoAnterior: EstadoComprobante.ENVIADO,
            estadoNuevo: EstadoComprobante.RECHAZADO,
            detalle: { origen: "envio-soap-fault", faultCode: error.faultCode, mensaje: error.message },
          },
        });
        return actualizado;
      });
    }

    // Error de red/infraestructura o de acceso (no un rechazo de SUNAT): no sabemos con
    // certeza si SUNAT llegó a procesar el envío, pero es más seguro dejarlo
    // reintentable (vuelve a FIRMADO) que dejarlo atascado en ENVIADO sin
    // CDR y sin botón de reintento en la UI.
    await prisma.$transaction(async (tx) => {
      await tx.comprobante.update({ where: { id: comprobanteId }, data: { estado: EstadoComprobante.FIRMADO } });
      await tx.comprobanteEvento.create({
        data: {
          comprobanteId,
          estadoAnterior: EstadoComprobante.ENVIADO,
          estadoNuevo: EstadoComprobante.FIRMADO,
          detalle: { origen: "envio-error-red", mensaje: error instanceof Error ? error.message : String(error) },
        },
      });
    });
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

    await tx.comprobanteEvento.create({
      data: {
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
    });

    return actualizado;
  });
}
