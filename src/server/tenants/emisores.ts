import { prisma } from "@/server/db/client";
import { AmbienteSunat, TipoComprobante, EstadoHomologacion, RegimenTributario } from "@/generated/prisma/client";
import {
  esComprobantePermitidoEnRegimen,
  seriesPorDefectoParaRegimen,
  validarRegimenParaRuc,
} from "@/server/sunat/regimenes";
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
  regimenTributario?: RegimenTributario;
  categoriaNrus?: number | null;
  coeficienteRenta?: number | null;
  ambienteSunat?: AmbienteSunat;
}

export async function crearEmisor(input: CrearEmisorInput) {
  const regimen = input.regimenTributario ?? RegimenTributario.RMT;
  const validacion = validarRegimenParaRuc(regimen, input.ruc);
  if (!validacion.valido) {
    throw new Error(validacion.mensaje);
  }

  return prisma.emisor.create({
    data: {
      ...input,
      regimenTributario: regimen,
      categoriaNrus: regimen === RegimenTributario.NRUS ? (input.categoriaNrus ?? 1) : null,
      coeficienteRenta:
        regimen === RegimenTributario.RMT || regimen === RegimenTributario.RG
          ? (input.coeficienteRenta ?? null)
          : null,
      ambienteSunat: input.ambienteSunat ?? AmbienteSunat.BETA,
    },
  });
}

export interface ActualizarEmisorInput {
  razonSocial: string;
  nombreComercial?: string | null;
  ubigeo: string;
  direccion: string;
  regimenTributario: RegimenTributario;
  categoriaNrus?: number | null;
  coeficienteRenta?: number | null;
}

// Actualiza los datos fiscales y régimen tributario del emisor. Si cambia de
// régimen (ej. NRUS -> RER/RMT/RG), aprovisiona automáticamente las series
// faltantes para el nuevo régimen y registra el cambio en EmisorEvento.
export async function actualizarDatosEmisor(
  emisorId: string,
  input: ActualizarEmisorInput,
  actorEmail: string,
) {
  return prisma.$transaction(async (tx) => {
    const actual = await tx.emisor.findUniqueOrThrow({ where: { id: emisorId } });

    const validacion = validarRegimenParaRuc(input.regimenTributario, actual.ruc);
    if (!validacion.valido) {
      throw new Error(validacion.mensaje);
    }

    const emisor = await tx.emisor.update({
      where: { id: emisorId },
      data: {
        razonSocial: input.razonSocial.trim(),
        nombreComercial: input.nombreComercial?.trim() || null,
        ubigeo: input.ubigeo.trim(),
        direccion: input.direccion.trim(),
        regimenTributario: input.regimenTributario,
        categoriaNrus:
          input.regimenTributario === RegimenTributario.NRUS ? (input.categoriaNrus ?? 1) : null,
        coeficienteRenta:
          input.regimenTributario === RegimenTributario.RMT || input.regimenTributario === RegimenTributario.RG
            ? (input.coeficienteRenta ?? null)
            : null,
      },
    });

    // Garantizar series mínimas del régimen seleccionado (ej. al pasar de NRUS a RER/RMT/RG)
    for (const { tipoComprobante, serie } of seriesPorDefectoParaRegimen(input.regimenTributario)) {
      await tx.serie.upsert({
        where: { emisorId_tipoComprobante_serie: { emisorId, tipoComprobante, serie } },
        create: { emisorId, tipoComprobante, serie },
        update: {},
      });
    }

    await tx.emisorEvento.create({
      data: {
        emisorId,
        tipo: "actualizacion_datos_emisor",
        detalle: {
          regimenAnterior: actual.regimenTributario,
          regimenNuevo: input.regimenTributario,
          categoriaNrus: emisor.categoriaNrus,
        },
        actorEmail,
      },
    });

    return emisor;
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
  if (!(await tieneCredencialSol(emisorId))) {
    throw new Error("Primero guarda el usuario y la clave SOL del emisor.");
  }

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

export function validarFormatoSerieSunat(tipoComprobante: TipoComprobante, serie: string): string | null {
  const normalizada = serie.trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(normalizada)) {
    return "La serie debe tener exactamente 4 caracteres alfanuméricos (ej. F001, B001, FC01, BC01, T001).";
  }
  const prefijo = normalizada[0];
  if (tipoComprobante === TipoComprobante.FACTURA && prefijo !== "F") {
    return "Las series de Factura deben empezar con 'F' (ej. F001).";
  }
  if (tipoComprobante === TipoComprobante.BOLETA && prefijo !== "B") {
    return "Las series de Boleta deben empezar con 'B' (ej. B001).";
  }
  if (
    (tipoComprobante === TipoComprobante.NOTA_CREDITO || tipoComprobante === TipoComprobante.NOTA_DEBITO) &&
    prefijo !== "F" &&
    prefijo !== "B"
  ) {
    return "Las series de Nota de Crédito/Débito deben empezar con 'F' (si afecta Factura) o 'B' (si afecta Boleta).";
  }
  if (tipoComprobante === TipoComprobante.GUIA_REMISION_REMITENTE && prefijo !== "T") {
    return "Las series de Guía de Remisión Remitente deben empezar con 'T' (ej. T001).";
  }
  return null;
}

export async function crearSerie(emisorId: string, tipoComprobante: TipoComprobante, serie: string) {
  const normalizada = serie.trim().toUpperCase();
  const errorFormato = validarFormatoSerieSunat(tipoComprobante, normalizada);
  if (errorFormato) {
    throw new Error(errorFormato);
  }

  const emisor = await prisma.emisor.findUniqueOrThrow({
    where: { id: emisorId },
    select: { regimenTributario: true },
  });
  if (!esComprobantePermitidoEnRegimen(emisor.regimenTributario, tipoComprobante)) {
    throw new Error(
      `El régimen ${emisor.regimenTributario} no permite emitir ${tipoComprobante}.`,
    );
  }
  if (
    emisor.regimenTributario === RegimenTributario.NRUS &&
    (tipoComprobante === TipoComprobante.NOTA_CREDITO || tipoComprobante === TipoComprobante.NOTA_DEBITO) &&
    !normalizada.startsWith("B")
  ) {
    throw new Error("En el Nuevo RUS las Notas de Crédito/Débito solo afectan Boletas y deben empezar con 'B' (ej. BC01).");
  }

  return prisma.serie.create({ data: { emisorId, tipoComprobante, serie: normalizada } });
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
