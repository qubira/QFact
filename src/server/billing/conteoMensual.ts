import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import { anioMesPeru } from "@/lib/fechaPeru";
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
//
// Bug real que esto corrige: la versión anterior leía el conteo (upsert con
// update:{}, sin tocar la fila) y RECIÉN DESPUÉS decidía si incrementar. Eso
// deja una ventana entre "leer" y "decidir" donde dos transacciones
// concurrentes en 499 pueden leer las dos 499, las dos pasar el chequeo
// (499 < 500) y las dos incrementar — resultado: 501, por encima del límite
// duro de SEE-SFS. Confirmado con una prueba real de dos creaciones
// simultáneas. La corrección: un solo upsert que YA incrementa de forma
// atómica, y el chequeo del límite se hace DESPUÉS, contra el valor
// resultante — si se pasó, se lanza el error y Prisma revierte el
// incremento junto con el resto de la transacción (rollback automático).
export async function registrarEmisionEnConteoMensual(
  tx: Prisma.TransactionClient,
  emisorId: string,
  fechaEmision: Date,
): Promise<ResultadoConteoMensual> {
  const { anio, mes } = anioMesPeru(fechaEmision);

  const conteo = await tx.conteoMensualEmisor.upsert({
    where: { emisorId_anio_mes: { emisorId, anio, mes } },
    create: { emisorId, anio, mes, cantidadEmitida: 1 },
    update: { cantidadEmitida: { increment: 1 } },
  });

  if (conteo.cantidadEmitida > LIMITE_MENSUAL_SEE_SFS) {
    throw new LimiteMensualSuperadoError(emisorId, anio, mes);
  }

  return {
    cantidadEmitida: conteo.cantidadEmitida,
    alerta: conteo.cantidadEmitida >= conteo.umbralAlerta,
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
  const { anio, mes } = anioMesPeru(fecha);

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
