import { prisma } from "@/server/db/client";
import { AmbienteSunat, TipoComprobante, EstadoHomologacion } from "@/generated/prisma/client";
import { cifrarSecreto } from "./crypto";

export interface CrearTenantInput {
  nombreComercial: string;
  emailContacto: string;
}

export async function crearTenant(input: CrearTenantInput) {
  return prisma.tenant.create({ data: input });
}

// Fallback cuando no hay (o no es válida) una selección explícita de emisor
// — el más antiguo del tenant. Usado directamente solo por el resolver de
// abajo y por flujos que no dependen de la selección del usuario (ej. scripts).
export async function obtenerEmisorPrincipal(tenantId: string) {
  return prisma.emisor.findFirst({ where: { tenantId }, orderBy: { createdAt: "asc" } });
}

export async function listarEmisoresDelTenant(tenantId: string) {
  return prisma.emisor.findMany({ where: { tenantId }, orderBy: { createdAt: "asc" } });
}

// Resuelve el emisor "actual" del panel: el que el usuario eligió (cookie),
// si existe y pertenece a este tenant, o si no el principal. Centralizado
// acá para que todas las páginas del dashboard usen el mismo criterio.
export async function resolverEmisorActual(tenantId: string, emisorIdSeleccionado: string | undefined) {
  if (emisorIdSeleccionado) {
    const emisor = await prisma.emisor.findFirst({ where: { id: emisorIdSeleccionado, tenantId } });
    if (emisor) return emisor;
  }
  return obtenerEmisorPrincipal(tenantId);
}

export interface CrearEmisorInput {
  tenantId: string;
  ruc: string;
  razonSocial: string;
  nombreComercial?: string;
  ubigeo: string;
  direccion: string;
  ambienteSunat?: AmbienteSunat;
}

export async function crearEmisor(input: CrearEmisorInput) {
  return prisma.emisor.create({
    data: {
      ...input,
      ambienteSunat: input.ambienteSunat ?? AmbienteSunat.BETA,
    },
  });
}

// Cifra y guarda (o reemplaza) las credenciales SOL de un emisor. Ambas partes
// del secreto se cifran con la versión de Master Key activa en este momento.
export async function registrarCredencialSol(emisorId: string, usuarioSol: string, claveSol: string) {
  const usuario = cifrarSecreto(usuarioSol);
  const clave = cifrarSecreto(claveSol);

  return prisma.emisorCredencialSol.upsert({
    where: { emisorId },
    create: {
      emisorId,
      usuarioSolCifrado: usuario.ciphertext,
      claveSolCifrada: clave.ciphertext,
      keyVersion: usuario.keyVersion,
    },
    update: {
      usuarioSolCifrado: usuario.ciphertext,
      claveSolCifrada: clave.ciphertext,
      keyVersion: usuario.keyVersion,
    },
  });
}

// Solo si existen — nunca devuelve el secreto en sí (eso solo se descifra en
// memoria justo antes de firmar/enviar, ver server/comprobantes/enviarComprobante.ts).
export async function tieneCredencialSol(emisorId: string): Promise<boolean> {
  const registro = await prisma.emisorCredencialSol.findUnique({ where: { emisorId }, select: { updatedAt: true } });
  return registro !== null;
}

// client_id/client_secret de la API REST de SUNAT ("Credenciales de API
// SUNAT" en el menú SOL) — los necesita el envío de Guía de Remisión, ver
// server/sunat/gre/client.ts. Requiere que ya exista un registro de
// credenciales SOL (usuario/clave) para este emisor.
export async function registrarCredencialApiGre(emisorId: string, clientId: string, clientSecret: string) {
  const idCifrado = cifrarSecreto(clientId);
  const secretCifrado = cifrarSecreto(clientSecret);

  return prisma.emisorCredencialSol.update({
    where: { emisorId },
    data: {
      apiClientIdCifrado: idCifrado.ciphertext,
      apiClientSecretCifrado: secretCifrado.ciphertext,
      apiKeyVersion: idCifrado.keyVersion,
    },
  });
}

export async function tieneCredencialApiGre(emisorId: string): Promise<boolean> {
  const registro = await prisma.emisorCredencialSol.findUnique({
    where: { emisorId },
    select: { apiClientIdCifrado: true },
  });
  return registro?.apiClientIdCifrado != null;
}

export async function crearSerie(emisorId: string, tipoComprobante: TipoComprobante, serie: string) {
  return prisma.serie.create({ data: { emisorId, tipoComprobante, serie } });
}

// Inicializa el registro de homologación (PENDIENTE) para los tipos de
// comprobante indicados — gate que impide enviar a Producción sin pasar Beta.
export async function inicializarHomologaciones(emisorId: string, tipos: TipoComprobante[]) {
  return Promise.all(
    tipos.map((tipoComprobante) =>
      prisma.emisorHomologacion.upsert({
        where: { emisorId_tipoComprobante: { emisorId, tipoComprobante } },
        create: { emisorId, tipoComprobante },
        update: {},
      }),
    ),
  );
}

export async function listarHomologaciones(emisorId: string) {
  return prisma.emisorHomologacion.findMany({
    where: { emisorId },
    orderBy: { tipoComprobante: "asc" },
  });
}

export async function listarSeries(emisorId: string) {
  return prisma.serie.findMany({ where: { emisorId }, orderBy: { tipoComprobante: "asc" } });
}

// Scoped por emisorId a propósito: nunca activar/desactivar la serie de otro
// emisor por más que alguien adivine un id — mismo criterio que revocarApiKey.
export async function alternarSerieActiva(id: string, emisorId: string, activo: boolean) {
  const { count } = await prisma.serie.updateMany({ where: { id, emisorId }, data: { activo } });
  if (count === 0) {
    throw new Error("Serie no encontrada para este emisor");
  }
}

// Acción de plataforma: QUBIRA marca el avance de homologación cuando SUNAT
// lo confirma (proceso externo, manual). No la puede tocar el propio tenant.
export async function actualizarHomologacion(
  emisorId: string,
  tipoComprobante: TipoComprobante,
  estado: EstadoHomologacion,
) {
  return prisma.emisorHomologacion.update({
    where: { emisorId_tipoComprobante: { emisorId, tipoComprobante } },
    data: {
      estado,
      fechaHomologacion: estado === EstadoHomologacion.HOMOLOGADO ? new Date() : null,
    },
  });
}

// Para el panel de plataforma: todos los emisores de todos los tenants.
export async function listarTodosLosEmisores() {
  return prisma.emisor.findMany({
    include: {
      tenant: true,
      homologaciones: { orderBy: { tipoComprobante: "asc" } },
      eventos: { orderBy: { createdAt: "desc" }, take: 5 },
    },
    orderBy: { createdAt: "asc" },
  });
}

// Cambia el ambiente SUNAT de un emisor (Beta <-> Producción) y deja
// registro de quién lo hizo y cuándo — a diferencia de la homologación (que
// ya tenía bitácora vía fechaHomologacion), este cambio no tenía ningún
// rastro. El gate real de seguridad (no enviar a Producción sin homologar)
// vive en enviarComprobante.ts y no depende de este registro.
export async function actualizarAmbienteSunat(emisorId: string, ambiente: AmbienteSunat, actorEmail: string) {
  return prisma.$transaction(async (tx) => {
    const anterior = await tx.emisor.findUniqueOrThrow({ where: { id: emisorId }, select: { ambienteSunat: true } });

    const emisor = await tx.emisor.update({ where: { id: emisorId }, data: { ambienteSunat: ambiente } });

    await tx.emisorEvento.create({
      data: {
        emisorId,
        tipo: "cambio_ambiente_sunat",
        detalle: { de: anterior.ambienteSunat, a: ambiente },
        actorEmail,
      },
    });

    return emisor;
  });
}
