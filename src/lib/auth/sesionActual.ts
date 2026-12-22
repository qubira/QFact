import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "@/server/db/client";
import { COOKIE_NAME, verificarSessionToken, type SesionPayload } from "./session";

// Solo para Server Components/Actions/Route Handlers (usa next/headers).
//
// El JWT dura 7 días y es stateless, así que por sí solo no se entera de que
// un admin desactivó al usuario o le cambió el rol. Por eso el estado real
// (activo, rol, tenant) se lee de la base; cache() evita repetir la consulta
// entre el layout y la página de un mismo render.
export const obtenerSesionActual = cache(async (): Promise<SesionPayload | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const sesion = await verificarSessionToken(token);
  if (!sesion) return null;

  const usuario = await prisma.user.findUnique({
    where: { id: sesion.userId },
    select: { activo: true, rol: true, tenantId: true, email: true, debeCambiarPassword: true },
  });
  if (!usuario?.activo) return null;

  return {
    userId: sesion.userId,
    rol: usuario.rol,
    tenantId: usuario.tenantId,
    email: usuario.email,
    debeCambiarPassword: usuario.debeCambiarPassword,
  };
});
