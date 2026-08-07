import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ApiAuthError, RateLimitExceededError } from "@/server/auth/apiAuth";
import { DominioError } from "@/server/errors";

// Mapeo centralizado de errores a respuestas JSON para las rutas /api/v1/*.
export function respuestaError(error: unknown): NextResponse {
  if (error instanceof RateLimitExceededError) {
    return NextResponse.json(
      { error: error.message },
      { status: 429, headers: { "Retry-After": String(error.reintentarEnSegundos) } },
    );
  }
  if (error instanceof ApiAuthError) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
  // Cubre no solo el parseo del body de cada ruta, sino también el parseo
  // interno de crearComprobante (ej. Nota de Crédito/Débito sin referencia)
  // — sin esto, ese caso caía al 500 genérico de abajo en vez de un 400 claro.
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "Datos inválidos", detalles: error.flatten() }, { status: 400 });
  }
  if (error instanceof DominioError) {
    return NextResponse.json({ error: error.message }, { status: 422 });
  }
  console.error("Error inesperado en /api/v1:", error);
  return NextResponse.json({ error: "Error interno" }, { status: 500 });
}
