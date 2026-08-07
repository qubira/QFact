import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import { LimiteMensualSuperadoError } from "@/server/errors";

// Límite duro de SEE-SFS: 500 comprobantes/mes por RUC.
export const LIMITE_MENSUAL_SEE_SFS = 500;
export const UMBRAL_ALERTA_DEFAULT = 400;

export interface ResultadoConteoMensual {
  cantidadEmitida: number;
  alerta: boolean;
}

// Debe llamarse dentro de la misma transacción que crea el Comprobante, para
// que el conteo y la emisión sean atómicos (o ambos pasan, o ninguno).
export async function registrarEmisionEnConteoMensual(
  tx: Prisma.TransactionClient,
  emisorId: string,
  fechaEmision: Date,
): Promise<ResultadoConteoMensual> {
  const anio = fechaEmision.getUTCFullYear();
  const mes = fechaEmision.getUTCMonth() + 1;

  const conteo = await tx.conteoMensualEmisor.upsert({
    where: { emisorId_anio_mes: { emisorId, anio, mes } },
    create: { emisorId, anio, mes },
    update: {},
  });

  if (conteo.cantidadEmitida >= LIMITE_MENSUAL_SEE_SFS) {
    throw new LimiteMensualSuperadoError(emisorId, anio, mes);
  }

  const actualizado = await tx.conteoMensualEmisor.update({
    where: { id: conteo.id },
    data: { cantidadEmitida: { increment: 1 } },
  });

  return {
    cantidadEmitida: actualizado.cantidadEmitida,
    alerta: actualizado.cantidadEmitida >= actualizado.umbralAlerta,
  };
}

export interface ConteoMensualActual {
  cantidadEmitida: number;
  umbralAlerta: number;
  limite: number;
  alerta: boolean;
  agotado: boolean;
}

// Solo lectura, para mostrar en el panel — no reserva nada. Si todavía no
// hay ningún comprobante emitido este mes, no existe la fila y se devuelve
// el estado en cero (sin crearla: no tiene sentido persistir un conteo de 0
// solo por consultarlo).
export async function obtenerConteoMensualActual(emisorId: string, fecha: Date = new Date()): Promise<ConteoMensualActual> {
  const anio = fecha.getUTCFullYear();
  const mes = fecha.getUTCMonth() + 1;

  const conteo = await prisma.conteoMensualEmisor.findUnique({
    where: { emisorId_anio_mes: { emisorId, anio, mes } },
  });

  const cantidadEmitida = conteo?.cantidadEmitida ?? 0;
  const umbralAlerta = conteo?.umbralAlerta ?? UMBRAL_ALERTA_DEFAULT;

  return {
    cantidadEmitida,
    umbralAlerta,
    limite: LIMITE_MENSUAL_SEE_SFS,
    alerta: cantidadEmitida >= umbralAlerta,
    agotado: cantidadEmitida >= LIMITE_MENSUAL_SEE_SFS,
  };
}
