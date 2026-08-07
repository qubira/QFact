import type { Prisma } from "@/generated/prisma/client";
import { anioMesPeru } from "@/lib/fechaPeru";

export interface ResultadoUsoMensualTenant {
  comprobantesEmitidosTotal: number;
}

// Uso agregado del tenant (suma de todos sus emisores) para el mes de
// fechaEmision — es lo que alimenta server/billing/calcularFacturacion.ts.
// Distinto de ConteoMensualEmisor, que es por emisor y existe para el
// límite de 500/mes de SEE-SFS.
export async function registrarUsoMensualTenant(
  tx: Prisma.TransactionClient,
  tenantId: string,
  fechaEmision: Date,
): Promise<ResultadoUsoMensualTenant> {
  const { anio, mes } = anioMesPeru(fechaEmision);

  const uso = await tx.tenantUsoMensual.upsert({
    where: { tenantId_anio_mes: { tenantId, anio, mes } },
    create: { tenantId, anio, mes, comprobantesEmitidosTotal: 1 },
    update: { comprobantesEmitidosTotal: { increment: 1 } },
  });

  return { comprobantesEmitidosTotal: uso.comprobantesEmitidosTotal };
}
