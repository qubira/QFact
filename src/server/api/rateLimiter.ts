// Rate limiting en memoria, por ventana fija. Suficiente para una sola
// instancia de Render (que es el plan de despliegue) — si en el futuro se
// escala a varias instancias, esto necesita moverse a un store compartido
// (Redis/Upstash), porque cada instancia tendría su propio conteo.
const VENTANA_MS = 60_000;
const LIMITE_POR_VENTANA = 60;

interface Bucket {
  cantidad: number;
  inicioVentana: number;
}

const buckets = new Map<string, Bucket>();

let llamadas = 0;
function limpiarBucketsViejos(ahora: number) {
  llamadas += 1;
  if (llamadas % 1000 !== 0) return; // barrido esporádico, no en cada llamada
  for (const [clave, bucket] of buckets) {
    if (ahora - bucket.inicioVentana > VENTANA_MS * 2) {
      buckets.delete(clave);
    }
  }
}

export interface ResultadoRateLimit {
  permitido: boolean;
  restante: number;
  reintentarEnSegundos: number;
}

// clave típica: `emisor:${emisorId}` — se limita por emisor, no por API key
// individual, para que no sirva de nada rotar de key para esquivar el límite.
export function verificarRateLimit(clave: string, limite: number = LIMITE_POR_VENTANA): ResultadoRateLimit {
  const ahora = Date.now();
  limpiarBucketsViejos(ahora);

  const bucket = buckets.get(clave);

  if (!bucket || ahora - bucket.inicioVentana >= VENTANA_MS) {
    buckets.set(clave, { cantidad: 1, inicioVentana: ahora });
    return { permitido: true, restante: limite - 1, reintentarEnSegundos: 0 };
  }

  if (bucket.cantidad >= limite) {
    const reintentarEnSegundos = Math.ceil((bucket.inicioVentana + VENTANA_MS - ahora) / 1000);
    return { permitido: false, restante: 0, reintentarEnSegundos };
  }

  bucket.cantidad += 1;
  return { permitido: true, restante: limite - bucket.cantidad, reintentarEnSegundos: 0 };
}
