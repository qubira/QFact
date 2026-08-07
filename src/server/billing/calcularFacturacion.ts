import { prisma } from "@/server/db/client";
import { Prisma, EstadoFacturacionUso } from "@/generated/prisma/client";

export interface FacturacionTenant {
  tenantId: string;
  nombreComercial: string;
  anio: number;
  mes: number;
  plan: {
    nombre: string;
    comprobantesIncluidosMes: number;
    precio: string;
    precioExcedente: string;
    moneda: string;
  } | null;
  comprobantesEmitidos: number;
  excedente: number;
  montoBase: string;
  montoExcedente: string;
  montoTotal: string;
  estadoFacturacion: EstadoFacturacionUso;
}

// Cuánto le corresponde facturar QUBIRA a un tenant por un mes dado: precio
// base del plan + (comprobantes por encima de lo incluido) * precio del
// excedente. Si no tiene suscripción activa, no hay monto que cobrar (caso
// del tenant interno de homologación, por ejemplo) pero igual se reporta
// el uso.
export async function calcularFacturacionTenant(
  tenantId: string,
  anio: number,
  mes: number,
): Promise<FacturacionTenant> {
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });

  const suscripcion = await prisma.tenantSuscripcion.findFirst({
    where: { tenantId, estado: "ACTIVA" },
    include: { plan: true },
    orderBy: { fechaInicio: "desc" },
  });

  const uso = await prisma.tenantUsoMensual.findUnique({
    where: { tenantId_anio_mes: { tenantId, anio, mes } },
  });

  const comprobantesEmitidos = uso?.comprobantesEmitidosTotal ?? 0;
  const estadoFacturacion = uso?.estadoFacturacion ?? EstadoFacturacionUso.PENDIENTE;

  if (!suscripcion) {
    return {
      tenantId,
      nombreComercial: tenant.nombreComercial,
      anio,
      mes,
      plan: null,
      comprobantesEmitidos,
      excedente: 0,
      montoBase: "0.00",
      montoExcedente: "0.00",
      montoTotal: "0.00",
      estadoFacturacion,
    };
  }

  const plan = suscripcion.plan;
  const excedente = Math.max(0, comprobantesEmitidos - plan.comprobantesIncluidosMes);
  const montoExcedente = new Prisma.Decimal(excedente).mul(plan.precioExcedente);
  const montoTotal = plan.precio.plus(montoExcedente);

  return {
    tenantId,
    nombreComercial: tenant.nombreComercial,
    anio,
    mes,
    plan: {
      nombre: plan.nombre,
      comprobantesIncluidosMes: plan.comprobantesIncluidosMes,
      precio: plan.precio.toFixed(2),
      precioExcedente: plan.precioExcedente.toFixed(2),
      moneda: plan.moneda,
    },
    comprobantesEmitidos,
    excedente,
    montoBase: plan.precio.toFixed(2),
    montoExcedente: montoExcedente.toFixed(2),
    montoTotal: montoTotal.toFixed(2),
    estadoFacturacion,
  };
}

export async function calcularFacturacionTodosLosTenants(anio: number, mes: number): Promise<FacturacionTenant[]> {
  const tenants = await prisma.tenant.findMany({ where: { estado: "ACTIVO" }, orderBy: { nombreComercial: "asc" } });
  return Promise.all(tenants.map((tenant) => calcularFacturacionTenant(tenant.id, anio, mes)));
}

export async function marcarUsoFacturado(tenantId: string, anio: number, mes: number) {
  return prisma.tenantUsoMensual.update({
    where: { tenantId_anio_mes: { tenantId, anio, mes } },
    data: { estadoFacturacion: EstadoFacturacionUso.FACTURADO },
  });
}
