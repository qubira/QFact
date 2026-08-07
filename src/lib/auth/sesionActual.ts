import { cookies } from "next/headers";
import { COOKIE_NAME, verificarSessionToken, type SesionPayload } from "./session";

// Solo para Server Components/Actions/Route Handlers (usa next/headers).
export async function obtenerSesionActual(): Promise<SesionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verificarSessionToken(token);
}
