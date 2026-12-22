// Seed del tenant/emisor/usuario de prueba usado para homologación en el
// ambiente Beta de SUNAT (RUC 10764275981) antes de habilitar clientes reales.
//
// Idempotente: se puede correr varias veces sin duplicar nada.

import "dotenv/config";
import { prisma } from "@/server/db/client";
import { RegimenTributario, TipoComprobante, type RolUsuario } from "@/generated/prisma/client";
import {
  crearTenant,
  crearEmisor,
  registrarCredencialSol,
  inicializarHomologaciones,
} from "@/server/tenants/emisores";
import { seriesPorDefectoParaRegimen } from "@/server/sunat/regimenes";
import { generarPasswordTemporal } from "@/server/tenants/usuarios";
import { hashPassword } from "@/lib/auth/password";
import { env } from "@/lib/env";

const RUC_PRUEBA = "10764275981";
const USUARIO_PRUEBA_EMAIL = "qubirasac@gmail.com";

const ADMIN_EMAIL = "admin@qubira.pe";

const PLANES = [
  { nombre: "Starter", comprobantesIncluidosMes: 100, precio: "49.00", precioExcedente: "0.80" },
  { nombre: "Pro", comprobantesIncluidosMes: 300, precio: "119.00", precioExcedente: "0.60" },
  { nombre: "Max", comprobantesIncluidosMes: 500, precio: "199.00", precioExcedente: "0" },
] as const;

async function asegurarSeries(emisorId: string, regimen: RegimenTributario) {
  for (const { tipoComprobante, serie } of seriesPorDefectoParaRegimen(regimen)) {
    await prisma.serie.upsert({
      where: { emisorId_tipoComprobante_serie: { emisorId, tipoComprobante, serie } },
      create: { emisorId, tipoComprobante, serie },
      update: {},
    });
  }
}

async function sembrarTenantYEmisor(): Promise<{ tenantId: string; emisorId: string }> {
  const existente = await prisma.emisor.findUnique({ where: { ruc: RUC_PRUEBA } });
  if (existente) {
    await asegurarSeries(existente.id, existente.regimenTributario);
    console.log(`Emisor de prueba RUC ${RUC_PRUEBA} ya existe (id=${existente.id}), series verificadas.`);
    return { tenantId: existente.tenantId, emisorId: existente.id };
  }

  const tenant = await crearTenant({
    nombreComercial: "QUBIRA (RUC 10 — homologación)",
    emailContacto: USUARIO_PRUEBA_EMAIL,
  });

  const emisor = await crearEmisor({
    tenantId: tenant.id,
    ruc: RUC_PRUEBA,
    razonSocial: "QUBIRA — PERSONA NATURAL CON NEGOCIO",
    regimenTributario: RegimenTributario.RMT,
    ubigeo: "150101",
    direccion: "Av. Ejemplo 123, Lima",
    ambienteSunat: "BETA",
  });

  await registrarCredencialSol(emisor.id, env.sunat.betaUsuarioSol, env.sunat.betaClaveSol);

  await asegurarSeries(emisor.id, emisor.regimenTributario);

  await inicializarHomologaciones(emisor.id, Object.values(TipoComprobante));

  console.log(`Emisor de prueba creado: tenant=${tenant.id}, emisor=${emisor.id} (RUC ${RUC_PRUEBA}, ambiente BETA, régimen RMT).`);
  return { tenantId: tenant.id, emisorId: emisor.id };
}

// Las contraseñas iniciales son aleatorias y se muestran una sola vez: el
// repositorio es público, así que ninguna puede estar escrita acá. Si se
// pierde, se genera otra con: npm run password -- <email>
async function crearUsuarioSiFalta(datos: { email: string; tenantId: string | null; rol: RolUsuario }) {
  if (await prisma.user.findUnique({ where: { email: datos.email } })) {
    console.log(`Usuario ${datos.email} ya existe, no se modifica.`);
    return;
  }
  const password = generarPasswordTemporal();
  await prisma.user.create({
    data: { ...datos, passwordHash: hashPassword(password), debeCambiarPassword: true },
  });
  console.log(`Usuario ${datos.email} creado. Contraseña temporal: ${password}`);
}

async function sembrarUsuarioDePrueba(tenantId: string) {
  await crearUsuarioSiFalta({ email: USUARIO_PRUEBA_EMAIL, tenantId, rol: "TENANT_ADMIN" });
}

// Usuario de plataforma (QUBIRA): tenantId null, ve facturación de todos los
// tenants. Distinto del usuario de prueba de arriba, que es un TENANT_ADMIN
// normal y solo ve su propio emisor.
async function sembrarUsuarioAdmin() {
  await crearUsuarioSiFalta({ email: ADMIN_EMAIL, tenantId: null, rol: "PLATFORM_ADMIN" });
}

async function sembrarPlanes(): Promise<Record<string, string>> {
  const idsPorNombre: Record<string, string> = {};
  for (const planInput of PLANES) {
    const existente = await prisma.plan.findFirst({ where: { nombre: planInput.nombre } });
    const plan =
      existente ??
      (await prisma.plan.create({
        data: {
          nombre: planInput.nombre,
          comprobantesIncluidosMes: planInput.comprobantesIncluidosMes,
          precio: planInput.precio,
          precioExcedente: planInput.precioExcedente,
        },
      }));
    idsPorNombre[planInput.nombre] = plan.id;
  }
  console.log(`Planes sembrados: ${Object.keys(idsPorNombre).join(", ")}`);
  return idsPorNombre;
}

async function sembrarSuscripcion(tenantId: string, planId: string) {
  const existente = await prisma.tenantSuscripcion.findFirst({ where: { tenantId, estado: "ACTIVA" } });
  if (existente) {
    console.log(`Tenant ${tenantId} ya tiene una suscripción activa (id=${existente.id}).`);
    return;
  }
  await prisma.tenantSuscripcion.create({
    data: { tenantId, planId, fechaInicio: new Date(), estado: "ACTIVA" },
  });
  console.log(`Suscripción creada: tenant=${tenantId}, plan=${planId}.`);
}

async function main() {
  const { tenantId } = await sembrarTenantYEmisor();
  await sembrarUsuarioDePrueba(tenantId);
  await sembrarUsuarioAdmin();
  const planIds = await sembrarPlanes();
  await sembrarSuscripcion(tenantId, planIds["Pro"]);
}

main()
  .catch((error) => {
    console.error("Error al sembrar datos iniciales:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
