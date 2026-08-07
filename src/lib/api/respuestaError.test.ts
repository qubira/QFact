import { describe, expect, it } from "vitest";
import { z } from "zod";
import { respuestaError } from "./respuestaError";
import { ApiAuthError, RateLimitExceededError } from "@/server/auth/apiAuth";
import { DominioError } from "@/server/errors";

describe("respuestaError", () => {
  it("mapea RateLimitExceededError a 429 con header Retry-After", async () => {
    const respuesta = respuestaError(new RateLimitExceededError(42));
    expect(respuesta.status).toBe(429);
    expect(respuesta.headers.get("Retry-After")).toBe("42");
    const body = await respuesta.json();
    expect(body.error).toMatch(/42s/);
  });

  it("mapea ApiAuthError a 401", async () => {
    const respuesta = respuestaError(new ApiAuthError("API key inválida"));
    expect(respuesta.status).toBe(401);
    const body = await respuesta.json();
    expect(body.error).toBe("API key inválida");
  });

  it("mapea ZodError a 400 con detalles del error de validación", async () => {
    const schema = z.object({ ruc: z.string().length(11) });
    const resultado = schema.safeParse({ ruc: "123" });
    expect(resultado.success).toBe(false);

    const respuesta = respuestaError(resultado.error);
    expect(respuesta.status).toBe(400);
    const body = await respuesta.json();
    expect(body.error).toBe("Datos inválidos");
    expect(body.detalles).toBeDefined();
  });

  it("mapea DominioError (ej. límite mensual, documento de referencia inválido) a 422", async () => {
    const respuesta = respuestaError(new DominioError("No se puede emitir: límite mensual alcanzado"));
    expect(respuesta.status).toBe(422);
    const body = await respuesta.json();
    expect(body.error).toBe("No se puede emitir: límite mensual alcanzado");
  });

  it("mapea cualquier error no reconocido a 500 sin filtrar detalles internos", async () => {
    const respuesta = respuestaError(new Error("detalle interno sensible de la base de datos"));
    expect(respuesta.status).toBe(500);
    const body = await respuesta.json();
    expect(body.error).toBe("Error interno");
    expect(JSON.stringify(body)).not.toContain("detalle interno sensible");
  });

  it("mapea un valor no-Error (ej. throw de un string) a 500", async () => {
    const respuesta = respuestaError("algo raro fue lanzado");
    expect(respuesta.status).toBe(500);
  });
});
