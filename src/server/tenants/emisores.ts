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

// MVP: un tenant = un emisor "principal" para el panel. El modelo ya soporta
// varios emisores por tenant (ver decisión de arquitectura); el selector de
// emisor en la UI queda para cuando haya un tenant real con más de uno.
export async function obtenerEmisorPrincipal(tenantId: string) {
  return prisma.emisor.findFirst({ where: { tenantId }, orderBy: { createdAt: "asc" } });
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
    include: { tenant: true, homologaciones: { orderBy: { tipoComprobante: "asc" } } },
    orderBy: { createdAt: "asc" },
  });
}
