import { prisma } from "@/server/db/client";
import { EstadoTenant } from "@/generated/prisma/client";

export async function listarTenantsConDetalle() {
  return prisma.tenant.findMany({
    orderBy: { nombreComercial: "asc" },
    include: {
      suscripciones: { where: { estado: "ACTIVA" }, include: { plan: true }, orderBy: { fechaInicio: "desc" }, take: 1 },
      usuarios: { select: { id: true, email: true, rol: true, activo: true, debeCambiarPassword: true, createdAt: true } },
      emisores: { select: { id: true, ruc: true, razonSocial: true, ambienteSunat: true }, orderBy: { createdAt: "asc" } },
    },
  });
}

export async function cambiarEstadoTenant(tenantId: string, estado: EstadoTenant) {
  return prisma.tenant.update({ where: { id: tenantId }, data: { estado } });
}

// Cierra la suscripción activa actual (si hay una) y abre una nueva sobre el
// plan indicado — se conserva el historial en vez de reescribir la fila.
export async function asignarPlanATenant(tenantId: string, planId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.tenantSuscripcion.updateMany({
      where: { tenantId, estado: "ACTIVA" },
      data: { estado: "FINALIZADA", fechaFin: new Date() },
    });

    return tx.tenantSuscripcion.create({
      data: { tenantId, planId, fechaInicio: new Date(), estado: "ACTIVA" },
    });
  });
}
