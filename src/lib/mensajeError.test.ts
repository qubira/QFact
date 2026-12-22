import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { mensajeError } from "./mensajeError";

describe("mensajeError", () => {
  it("devuelve el primer mensaje de validación, no el JSON de Zod", () => {
    const { error } = z.object({ a: z.string().min(1, "Falta A") }).safeParse({ a: "" });
    expect(mensajeError(error, "x")).toBe("Falta A");
  });

  it("quita los ids internos", () => {
    expect(mensajeError(new Error("El emisor cmxyxhfv40001qcvb7shxz4kg no tiene certificado"), "x")).toBe(
      "El emisor no tiene certificado",
    );
  });

  it("no muestra errores de Prisma", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const error = Object.assign(new Error("Invalid `prisma.x()`"), { name: "PrismaClientKnownRequestError" });
    expect(mensajeError(error, "No se pudo guardar")).toBe("No se pudo guardar");
  });
});
