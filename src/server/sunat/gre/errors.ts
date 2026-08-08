export interface SunatGreErrorDetalle {
  codError: string;
  desError: string;
}

// Formato de error de la API REST de GRE (manual "Plataforma nueva GRE",
// sección 1.3) — nada que ver con SunatSoapFaultError, que es XML/SOAP.
export class SunatGreApiError extends Error {
  constructor(
    public readonly httpStatus: number,
    public readonly cod: string,
    mensaje: string,
    public readonly errores: SunatGreErrorDetalle[] = [],
  ) {
    const detalle = errores.map((e) => `${e.codError}: ${e.desError}`).join("; ");
    super(`SUNAT (GRE API) respondió HTTP ${httpStatus} (cod ${cod}): ${mensaje}${detalle ? ` [${detalle}]` : ""}`);
    this.name = "SunatGreApiError";
  }
}

export function parsearErrorGre(httpStatus: number, cuerpoTexto: string): SunatGreApiError {
  try {
    const data = JSON.parse(cuerpoTexto) as { cod?: string; msg?: string; errors?: SunatGreErrorDetalle[] };
    return new SunatGreApiError(httpStatus, data.cod ?? String(httpStatus), data.msg ?? "sin mensaje", data.errors ?? []);
  } catch {
    return new SunatGreApiError(httpStatus, String(httpStatus), cuerpoTexto.slice(0, 500));
  }
}
