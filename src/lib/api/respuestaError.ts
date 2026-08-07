import { NextResponse } from "next/server";
import { ApiAuthError } from "@/server/auth/apiAuth";
import { DominioError } from "@/server/errors";

// Mapeo centralizado de errores a respuestas JSON para las rutas /api/v1/*.
export function respuestaError(error: unknown): NextResponse {
  if (error instanceof ApiAuthError) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
  if (error instanceof DominioError) {
    return NextResponse.json({ error: error.message }, { status: 422 });
  }
  console.error("Error inesperado en /api/v1:", error);
  return NextResponse.json({ error: "Error interno" }, { status: 500 });
}
