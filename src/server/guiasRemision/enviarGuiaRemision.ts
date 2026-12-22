import { prisma } from "@/server/db/client";
import { EstadoComprobante, AmbienteSunat, EstadoHomologacion, TipoComprobante } from "@/generated/prisma/client";
import { SunatGreClient, type ConsultaGreResultado } from "@/server/sunat/gre/client";
import { SunatGreApiError } from "@/server/sunat/gre/errors";
import { parsearCdr, estadoDesdeCdr } from "@/server/sunat/soap/cdr";
import { unzipPrimerArchivo, zipXml } from "@/server/sunat/soap/zip";
import { descifrarSecretoUtf8 } from "@/server/tenants/crypto";
import { nombreArchivo } from "@/server/sunat/ubl";
import { env } from "@/lib/env";

// Cuántas veces reintentar consultarEnvio() en el mismo request, antes de
// dejar la guía en ENVIADO con el ticket guardado para consultarlo después
// (botón "Consultar estado" — ver src/app/dashboard/guias-remision/[id]/actions.ts).
// No es indefinido: SUNAT documenta el envío como asíncrono, no hay garantía
// de que el CDR esté listo en segundos.
const INTENTOS_CONSULTA = 3;
const ESPERA_ENTRE_INTENTOS_MS = 3000;

function esperar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function construirCliente(emisor: {
  ruc: string;
  ambienteSunat: AmbienteSunat;
  credencialSol: {
    usuarioSolCifrado: Uint8Array;
    claveSolCifrada: Uint8Array;
    keyVersion: number;
    apiClientIdCifrado: Uint8Array | null;
    apiClientSecretCifrado: Uint8Array | null;
    apiKeyVersion: number | null;
  } | null;
}): Promise<SunatGreClient> {
  const credencial = emisor.credencialSol;
  if (!credencial) {
    throw new Error(`El emisor no tiene credenciales SOL registradas`);
  }
  if (!credencial.apiClientIdCifrado || !credencial.apiClientSecretCifrado || credencial.apiKeyVersion == null) {
    throw new Error(
      `El emisor no tiene credenciales de API SUNAT (client_id/client_secret) registradas — se generan una ` +
        `sola vez desde el menú SOL ("Credenciales de API SUNAT") y se cargan en Emisor › Credenciales SOL.`,
    );
  }

  const usuarioSol = descifrarSecretoUtf8(credencial.usuarioSolCifrado, credencial.keyVersion);
  const claveSol = descifrarSecretoUtf8(credencial.claveSolCifrada, credencial.keyVersion);
  const clientId = descifrarSecretoUtf8(credencial.apiClientIdCifrado, credencial.apiKeyVersion);
  const clientSecret = descifrarSecretoUtf8(credencial.apiClientSecretCifrado, credencial.apiKeyVersion);

  const esBeta = emisor.ambienteSunat === AmbienteSunat.BETA;
  return new SunatGreClient({
    authEndpoint: esBeta ? env.sunat.gre.authBetaEndpoint : env.sunat.gre.authProdEndpoint,
    apiEndpoint: esBeta ? env.sunat.gre.apiBetaEndpoint : env.sunat.gre.apiProdEndpoint,
    ruc: emisor.ruc,
    usuarioSol,
    claveSol,
    clientId,
    clientSecret,
  });
}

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

  const cliente = await construirCliente(guia.emisor);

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
      detalle: { origen: "envio-claim" },
    },
  });

  const nombre = nombreArchivo(guia.emisor.ruc, TipoComprobante.GUIA_REMISION_REMITENTE, guia.serie, guia.correlativo);

  let numTicket: string;
  try {
    const zipBuffer = await zipXml(nombre, guia.xmlFirmado);
    ({ numTicket } = await cliente.enviarGuia(nombre, zipBuffer));

    await prisma.guiaRemision.update({ where: { id: guiaRemisionId }, data: { ticket: numTicket } });
    await prisma.guiaRemisionEvento.create({
      data: { guiaRemisionId, estadoAnterior: EstadoComprobante.ENVIADO, estadoNuevo: EstadoComprobante.ENVIADO, detalle: { origen: "ticket-recibido", numTicket } },
    });
  } catch (error) {
    if (error instanceof SunatGreApiError) {
      return prisma.$transaction(async (tx) => {
        const actualizado = await tx.guiaRemision.update({
          where: { id: guiaRemisionId },
          data: { estado: EstadoComprobante.RECHAZADO, cdrCodigoRespuesta: error.cod, cdrDescripcion: error.message },
        });
        await tx.guiaRemisionEvento.create({
          data: {
            guiaRemisionId,
            estadoAnterior: EstadoComprobante.ENVIADO,
            estadoNuevo: EstadoComprobante.RECHAZADO,
            detalle: { origen: "envio-api-error", cod: error.cod, mensaje: error.message },
          },
        });
        return actualizado;
      });
    }

    // Error de red/infraestructura: más seguro dejarlo reintentable (vuelve
    // a FIRMADO) que atascado en ENVIADO sin saber si SUNAT llegó a procesarlo.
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

  // Con ticket, SUNAT ya recibió la guía: si falla la consulta, se queda en
  // ENVIADO para volver a consultar. Regresarla a FIRMADO la enviaría dos veces.
  try {
    return await intentarResolverTicket(guiaRemisionId, cliente, numTicket);
  } catch {
    return prisma.guiaRemision.findUniqueOrThrow({ where: { id: guiaRemisionId } });
  }
}

// Reintenta la consulta de un ticket ya emitido (guía que quedó en ENVIADO
// porque el CDR no estuvo listo dentro de los intentos iniciales).
export async function consultarEstadoGuiaRemision(guiaRemisionId: string) {
  const guia = await prisma.guiaRemision.findUniqueOrThrow({
    where: { id: guiaRemisionId },
    include: { emisor: { include: { credencialSol: true } } },
  });

  if (guia.estado !== EstadoComprobante.ENVIADO || !guia.ticket) {
    throw new Error(`La guía ${guiaRemisionId} no tiene un ticket pendiente de consultar`);
  }

  const cliente = await construirCliente(guia.emisor);
  return intentarResolverTicket(guiaRemisionId, cliente, guia.ticket, 1);
}

async function intentarResolverTicket(
  guiaRemisionId: string,
  cliente: SunatGreClient,
  ticket: string,
  intentos: number = INTENTOS_CONSULTA,
) {
  let resultado: ConsultaGreResultado | null = null;

  for (let intento = 0; intento < intentos; intento++) {
    if (intento > 0) await esperar(ESPERA_ENTRE_INTENTOS_MS);
    resultado = await cliente.consultarEnvio(ticket);
    if (resultado.cdrGenerado || resultado.error) break;
  }

  if (!resultado || (!resultado.cdrGenerado && !resultado.error)) {
    // Sigue en proceso — se queda en ENVIADO con el ticket guardado, para
    // reintentar más tarde con consultarEstadoGuiaRemision().
    return prisma.guiaRemision.findUniqueOrThrow({ where: { id: guiaRemisionId } });
  }

  if (resultado.error) {
    return prisma.$transaction(async (tx) => {
      const actualizado = await tx.guiaRemision.update({
        where: { id: guiaRemisionId },
        data: {
          estado: EstadoComprobante.RECHAZADO,
          cdrCodigoRespuesta: resultado!.error!.numError,
          cdrDescripcion: resultado!.error!.desError,
        },
      });
      await tx.guiaRemisionEvento.create({
        data: {
          guiaRemisionId,
          estadoAnterior: EstadoComprobante.ENVIADO,
          estadoNuevo: EstadoComprobante.RECHAZADO,
          detalle: { origen: "consulta-error", ...resultado!.error },
        },
      });
      return actualizado;
    });
  }

  // cdrGenerado === true: mismo formato de siempre (CDR zipeado en base64) —
  // se reutiliza toda la infraestructura de zip.ts/cdr.ts del billService.
  const cdrZip = Buffer.from(resultado.cdrBase64!, "base64");
  const { contenido: cdrXml } = await unzipPrimerArchivo(cdrZip);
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
