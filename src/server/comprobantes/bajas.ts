import { AmbienteSunat, EstadoComprobante, TipoComprobante } from "@/generated/prisma/client";
import { env } from "@/lib/env";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { prisma } from "@/server/db/client";
import { ComunicacionBajaInvalidaError } from "@/server/errors";
import { firmarXml } from "@/server/sunat/signing/signer";
import { estadoDesdeCdr, parsearCdr } from "@/server/sunat/soap/cdr";
import { SunatSoapClient } from "@/server/sunat/soap/client";
import { SunatSoapFaultError } from "@/server/sunat/soap/respuesta";
import {
  construirIdentificadorBaja,
  construirXmlComunicacionBaja,
  nombreArchivoComunicacionBaja,
} from "@/server/sunat/ubl";
import { obtenerCertificadoParaFirma } from "@/server/tenants/certificados";
import { descifrarSecretoUtf8 } from "@/server/tenants/crypto";

// Regla SUNAT: la Comunicación de Baja (RA) solo aplica a Facturas (F...) y
// Notas de Crédito/Débito asociadas a Facturas (F...). Las Boletas (B...) se
// anulan con Nota de Crédito tipo 01 (Anulación de la operación) o Resumen Diario.
export function esComprobanteAnulablePorBaja(tipoComprobante: TipoComprobante, serie: string): boolean {
  if (tipoComprobante === TipoComprobante.FACTURA) return true;
  if (
    (tipoComprobante === TipoComprobante.NOTA_CREDITO || tipoComprobante === TipoComprobante.NOTA_DEBITO) &&
    serie.toUpperCase().startsWith("F")
  ) {
    return true;
  }
  return false;
}

export async function crearYEnviarComunicacionBaja(input: {
  emisorId: string;
  comprobanteId: string;
  motivo: string;
}) {
  const motivo = input.motivo.trim();
  if (motivo.length < 3) {
    throw new ComunicacionBajaInvalidaError("Indica un motivo válido de al menos 3 caracteres para la baja.");
  }

  const comprobante = await prisma.comprobante.findUnique({
    where: { id: input.comprobanteId },
    include: {
      emisor: { include: { credencialSol: true } },
      comunicacionesBaja: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!comprobante || comprobante.emisorId !== input.emisorId) {
    throw new ComunicacionBajaInvalidaError("Comprobante no encontrado para este emisor.");
  }

  if (comprobante.estado !== EstadoComprobante.ACEPTADO && comprobante.estado !== EstadoComprobante.OBSERVADO) {
    throw new ComunicacionBajaInvalidaError(
      `Solo se pueden dar de baja comprobantes ACEPTADOS u OBSERVADOS (estado actual: ${comprobante.estado}).`,
    );
  }

  if (!esComprobanteAnulablePorBaja(comprobante.tipoComprobante, comprobante.serie)) {
    throw new ComunicacionBajaInvalidaError(
      "Las Boletas de Venta (y sus notas serie B) no se anulan por Comunicación de Baja (RA) en SUNAT. " +
        "Emite una Nota de Crédito (motivo 01 — Anulación de la operación) referenciando la Boleta.",
    );
  }

  const bajaPendiente = comprobante.comunicacionesBaja.find(
    (b) => b.estado === EstadoComprobante.ENVIADO || b.estado === EstadoComprobante.ACEPTADO,
  );
  if (bajaPendiente) {
    throw new ComunicacionBajaInvalidaError(
      `Este comprobante ya tiene una Comunicación de Baja (${bajaPendiente.identificador}) en estado ${bajaPendiente.estado}.`,
    );
  }

  const credencial = comprobante.emisor.credencialSol;
  if (!credencial) {
    throw new ComunicacionBajaInvalidaError("El emisor no tiene credenciales SOL configuradas.");
  }

  const fechaComunicacion = new Date();
  const prefijoFecha = `RA-${formatearFechaPeru(fechaComunicacion).replace(/-/g, "")}-`;

  const ultimaHoy = await prisma.comunicacionBaja.findFirst({
    where: {
      emisorId: input.emisorId,
      identificador: { startsWith: prefijoFecha },
    },
    orderBy: { correlativoDia: "desc" },
    select: { correlativoDia: true },
  });

  const correlativoDia = (ultimaHoy?.correlativoDia ?? 0) + 1;
  const identificador = construirIdentificadorBaja(fechaComunicacion, correlativoDia);

  const xmlSinFirmar = construirXmlComunicacionBaja({
    identificador,
    fechaGeneracion: comprobante.fechaEmision,
    fechaComunicacion,
    emisor: {
      ruc: comprobante.emisor.ruc,
      razonSocial: comprobante.emisor.razonSocial,
    },
    items: [
      {
        numeroLinea: 1,
        tipoComprobante: comprobante.tipoComprobante as Extract<
          TipoComprobante,
          "FACTURA" | "NOTA_CREDITO" | "NOTA_DEBITO"
        >,
        serie: comprobante.serie,
        correlativo: comprobante.correlativo,
        motivo,
      },
    ],
  });

  const certificado = await obtenerCertificadoParaFirma(input.emisorId);
  const xmlFirmado = firmarXml(xmlSinFirmar, certificado.privateKeyPem, certificado.certificatePem);

  const baja = await prisma.comunicacionBaja.create({
    data: {
      emisorId: input.emisorId,
      comprobanteId: comprobante.id,
      identificador,
      correlativoDia,
      fechaGeneracion: comprobante.fechaEmision,
      fechaComunicacion,
      motivo,
      estado: EstadoComprobante.FIRMADO,
      xmlFirmado,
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

  const nombre = nombreArchivoComunicacionBaja(comprobante.emisor.ruc, identificador);

  try {
    const ticket = await client.sendSummary(nombre, xmlFirmado);
    const enviada = await prisma.comunicacionBaja.update({
      where: { id: baja.id },
      data: { estado: EstadoComprobante.ENVIADO, ticket },
    });

    // Intento inmediato de consulta: en SUNAT Beta/Prod suele estar listo en
    // segundos; si sigue en proceso ("98"), queda en ENVIADO con su ticket
    // para que el usuario pulse "Consultar estado de baja".
    try {
      return await consultarEstadoComunicacionBaja(enviada.id);
    } catch {
      return enviada;
    }
  } catch (error) {
    if (error instanceof SunatSoapFaultError) {
      return prisma.comunicacionBaja.update({
        where: { id: baja.id },
        data: {
          estado: EstadoComprobante.RECHAZADO,
          cdrCodigoRespuesta: error.faultCode,
          cdrDescripcion: error.message,
        },
      });
    }
    throw error;
  }
}

export async function consultarEstadoComunicacionBaja(bajaId: string) {
  const baja = await prisma.comunicacionBaja.findUniqueOrThrow({
    where: { id: bajaId },
    include: {
      emisor: { include: { credencialSol: true } },
      comprobante: true,
    },
  });

  if (!baja.ticket) {
    throw new ComunicacionBajaInvalidaError("Esta comunicación de baja no tiene ticket de SUNAT para consultar.");
  }

  const credencial = baja.emisor.credencialSol;
  if (!credencial) {
    throw new ComunicacionBajaInvalidaError("El emisor no tiene credenciales SOL configuradas.");
  }

  const usuarioSol = descifrarSecretoUtf8(credencial.usuarioSolCifrado, credencial.keyVersion);
  const claveSol = descifrarSecretoUtf8(credencial.claveSolCifrada, credencial.keyVersion);
  const endpoint = baja.emisor.ambienteSunat === AmbienteSunat.BETA ? env.sunat.betaEndpoint : env.sunat.prodEndpoint;

  const client = new SunatSoapClient({
    endpoint,
    ruc: baja.emisor.ruc,
    usuarioSol,
    claveSol,
  });

  const respuesta = await client.getStatus(baja.ticket);

  if (!respuesta.cdrXml) {
    // "98" (o "0098") = en proceso. Cualquier otro código sin CDR es un error
    // definitivo: si no se registra, la baja queda ENVIADA para siempre y
    // bloquea un nuevo intento.
    const codigo = Number(respuesta.statusCode);
    if (!respuesta.statusCode || Number.isNaN(codigo) || codigo === 98 || codigo === 0) {
      return baja;
    }
    return prisma.comunicacionBaja.update({
      where: { id: baja.id },
      data: {
        estado: EstadoComprobante.RECHAZADO,
        cdrCodigoRespuesta: respuesta.statusCode,
        cdrDescripcion: respuesta.statusMessage ?? "SUNAT no pudo procesar la comunicación de baja.",
      },
    });
  }

  const cdr = parsearCdr(respuesta.cdrXml);
  const estadoBaja = estadoDesdeCdr(cdr);

  return prisma.$transaction(async (tx) => {
    const bajaActualizada = await tx.comunicacionBaja.update({
      where: { id: baja.id },
      data: {
        estado: estadoBaja,
        cdrXml: Buffer.from(respuesta.cdrXml!, "utf8"),
        cdrCodigoRespuesta: cdr.codigoRespuesta,
        cdrDescripcion: cdr.descripcion,
      },
    });

    if (estadoBaja === EstadoComprobante.ACEPTADO || estadoBaja === EstadoComprobante.OBSERVADO) {
      await tx.comprobante.update({
        where: { id: baja.comprobanteId },
        data: { estado: EstadoComprobante.ANULADO },
      });
      await tx.comprobanteEvento.create({
        data: {
          comprobanteId: baja.comprobanteId,
          estadoAnterior: baja.comprobante.estado,
          estadoNuevo: EstadoComprobante.ANULADO,
          detalle: {
            origen: "comunicacion-baja",
            identificador: baja.identificador,
            motivo: baja.motivo,
            codigoRespuesta: cdr.codigoRespuesta,
            descripcion: cdr.descripcion,
          },
        },
      });
    }

    return bajaActualizada;
  });
}
