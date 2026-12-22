import { obtenerEmisorActual } from "./emisorActual";
import { obtenerSesionActual } from "./sesionActual";
import type { SesionPayload } from "./session";

// LECTURA solo consulta: no emite, no reenvía, no anula ni cambia la
// configuración del emisor.
export function puedeEscribir(rol: string): boolean {
  return rol === "TENANT_ADMIN" || rol === "OPERADOR";
}

export type Autorizacion =
  | { error: string; sesion?: undefined }
  | { error?: undefined; sesion: SesionPayload & { tenantId: string } };

// Punto único de autorización para las Server Actions del panel que modifican datos.
export async function autorizarEscritura(): Promise<Autorizacion> {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    return { error: "Tu sesión terminó. Vuelve a ingresar." };
  }
  if (!puedeEscribir(sesion.rol)) {
    return { error: "Tu usuario es de solo lectura y no puede realizar esta acción." };
  }
  return { sesion: { ...sesion, tenantId: sesion.tenantId } };
}

// Igual que autorizarEscritura, pero además resuelve el emisor seleccionado.
export async function autorizarEmisor() {
  const { error, sesion } = await autorizarEscritura();
  if (!sesion) return { error };

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) return { error: "No hay un emisor registrado para tu cuenta." };

  return { sesion, emisor };
}
