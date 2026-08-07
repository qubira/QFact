// Perú no observa horario de verano — está siempre en UTC-5, todo el año,
// sin excepción. Por eso alcanza con un offset fijo (nada de librerías de
// timezone con reglas de DST).
//
// Bug real que esto corrige: usar Date#toISOString()/getUTCFullYear() para
// "la fecha de hoy" o "el mes actual" es incorrecto en Perú — cualquier
// comprobante emitido entre las 19:00 y 23:59 hora Perú cae, en UTC, en el
// día (o incluso el mes) siguiente. Eso rompía la fecha de emisión que
// viaja en el XML a SUNAT, el QR, el PDF, y el conteo mensual (límite
// SEE-SFS y billing interno) para transacciones nocturnas.
const OFFSET_HORAS_PERU = -5;

function comoFechaLocalPeru(fecha: Date): Date {
  return new Date(fecha.getTime() + OFFSET_HORAS_PERU * 60 * 60 * 1000);
}

// "YYYY-MM-DD" en hora Perú.
export function formatearFechaPeru(fecha: Date): string {
  const local = comoFechaLocalPeru(fecha);
  const anio = local.getUTCFullYear();
  const mes = String(local.getUTCMonth() + 1).padStart(2, "0");
  const dia = String(local.getUTCDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

// "HH:MM:SS" en hora Perú.
export function formatearHoraPeru(fecha: Date): string {
  const local = comoFechaLocalPeru(fecha);
  const horas = String(local.getUTCHours()).padStart(2, "0");
  const minutos = String(local.getUTCMinutes()).padStart(2, "0");
  const segundos = String(local.getUTCSeconds()).padStart(2, "0");
  return `${horas}:${minutos}:${segundos}`;
}

export interface AnioMes {
  anio: number;
  mes: number;
}

// Para bucketing mensual (límite SEE-SFS, uso/billing interno) en hora Perú.
export function anioMesPeru(fecha: Date): AnioMes {
  const local = comoFechaLocalPeru(fecha);
  return { anio: local.getUTCFullYear(), mes: local.getUTCMonth() + 1 };
}
