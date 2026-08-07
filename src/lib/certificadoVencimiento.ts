const DIAS_ALERTA_VENCIMIENTO = 30;
const MS_POR_DIA = 24 * 60 * 60 * 1000;

export type EstadoVencimientoCertificado = "vencido" | "por_vencer" | "vigente";

export interface VencimientoCertificado {
  estado: EstadoVencimientoCertificado;
  diasParaVencer: number;
}

// Pura y separada del componente para poder testear el cálculo de días sin
// tocar la base de datos — mismo criterio que src/lib/fechaPeru.ts: las
// cuentas de fechas son exactamente donde ya aparecieron bugs reales antes.
export function evaluarVencimientoCertificado(fechaVencimiento: Date, ahora: Date = new Date()): VencimientoCertificado {
  const diasParaVencer = Math.ceil((fechaVencimiento.getTime() - ahora.getTime()) / MS_POR_DIA);

  if (diasParaVencer < 0) {
    return { estado: "vencido", diasParaVencer };
  }
  if (diasParaVencer <= DIAS_ALERTA_VENCIMIENTO) {
    return { estado: "por_vencer", diasParaVencer };
  }
  return { estado: "vigente", diasParaVencer };
}
