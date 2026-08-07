import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verificarRateLimit } from "./rateLimiter";

// Cada test usa una clave única (no comparte bucket con otros) porque el
// límite se guarda en un Map a nivel de módulo, compartido entre tests.
let contador = 0;
function claveUnica(): string {
  contador += 1;
  return `test-emisor:${contador}`;
}

describe("verificarRateLimit", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("permite peticiones mientras estén bajo el límite, y descuenta 'restante'", () => {
    const clave = claveUnica();
    const r1 = verificarRateLimit(clave, 3);
    const r2 = verificarRateLimit(clave, 3);
    const r3 = verificarRateLimit(clave, 3);

    expect(r1).toEqual({ permitido: true, restante: 2, reintentarEnSegundos: 0 });
    expect(r2).toEqual({ permitido: true, restante: 1, reintentarEnSegundos: 0 });
    expect(r3).toEqual({ permitido: true, restante: 0, reintentarEnSegundos: 0 });
  });

  it("bloquea la petición que excede el límite dentro de la misma ventana", () => {
    const clave = claveUnica();
    verificarRateLimit(clave, 2);
    verificarRateLimit(clave, 2);
    const excedida = verificarRateLimit(clave, 2);

    expect(excedida.permitido).toBe(false);
    expect(excedida.restante).toBe(0);
    expect(excedida.reintentarEnSegundos).toBeGreaterThan(0);
  });

  it("restablece el conteo al pasar la ventana de 60 segundos", () => {
    const clave = claveUnica();
    verificarRateLimit(clave, 1);
    const bloqueada = verificarRateLimit(clave, 1);
    expect(bloqueada.permitido).toBe(false);

    vi.advanceTimersByTime(60_000);

    const nuevaVentana = verificarRateLimit(clave, 1);
    expect(nuevaVentana).toEqual({ permitido: true, restante: 0, reintentarEnSegundos: 0 });
  });

  it("mantiene contadores independientes por clave (emisor)", () => {
    const claveA = claveUnica();
    const claveB = claveUnica();

    verificarRateLimit(claveA, 1);
    const excedidaA = verificarRateLimit(claveA, 1);
    const primeraB = verificarRateLimit(claveB, 1);

    expect(excedidaA.permitido).toBe(false);
    expect(primeraB.permitido).toBe(true);
  });

  it("usa el límite por defecto de 60/min cuando no se especifica uno", () => {
    const clave = claveUnica();
    for (let i = 0; i < 60; i++) {
      expect(verificarRateLimit(clave).permitido).toBe(true);
    }
    expect(verificarRateLimit(clave).permitido).toBe(false);
  });
});
