import { describe, expect, it } from "vitest";
import { parsearErrorGre, SunatGreApiError } from "./errors";

describe("parsearErrorGre", () => {
  it("parsea un error general (nivel A) con cod/msg", () => {
    const cuerpo = JSON.stringify({
      cod: "500",
      msg: "Internal Server Error - Se presento una condicion inesperada",
      exc: "java.lang.NullPointerException",
    });
    const error = parsearErrorGre(500, cuerpo);
    expect(error).toBeInstanceOf(SunatGreApiError);
    expect(error.httpStatus).toBe(500);
    expect(error.cod).toBe("500");
    expect(error.message).toContain("Internal Server Error");
  });

  it("parsea un error específico (nivel B, HTTP 422) con el array de errors", () => {
    const cuerpo = JSON.stringify({
      cod: "422",
      msg: "Unprocessable Entity - Se presentaron errores de validacion",
      exc: null,
      errors: [{ codError: "166", desError: "Código de ticket no enviado." }],
    });
    const error = parsearErrorGre(422, cuerpo);
    expect(error.httpStatus).toBe(422);
    expect(error.cod).toBe("422");
    expect(error.errores).toEqual([{ codError: "166", desError: "Código de ticket no enviado." }]);
    expect(error.message).toContain("166: Código de ticket no enviado.");
  });

  it("no lanza si el cuerpo no es JSON válido — cae a un error genérico con el texto crudo", () => {
    const error = parsearErrorGre(503, "<html>Service Unavailable</html>");
    expect(error.httpStatus).toBe(503);
    expect(error.cod).toBe("503");
    expect(error.message).toContain("Service Unavailable");
  });

  it("maneja un cuerpo JSON vacío sin cod/msg/errors", () => {
    const error = parsearErrorGre(400, "{}");
    expect(error.httpStatus).toBe(400);
    expect(error.cod).toBe("400");
    expect(error.errores).toEqual([]);
  });
});
