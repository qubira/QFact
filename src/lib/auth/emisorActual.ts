import { cookies } from "next/headers";
import { resolverEmisorActual } from "@/server/tenants/emisores";

// Solo para Server Components/Actions (usa next/headers). Separado de
// server/tenants/emisores.ts para que ese módulo se pueda importar también
// desde contextos sin cookies (scripts, API por API key).
export const COOKIE_EMISOR = "qf_emisor_id";

export async function obtenerEmisorActual(tenantId: string) {
  const cookieStore = await cookies();
  const emisorIdSeleccionado = cookieStore.get(COOKIE_EMISOR)?.value;
  return resolverEmisorActual(tenantId, emisorIdSeleccionado);
}
