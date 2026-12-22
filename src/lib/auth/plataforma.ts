import { redirect } from "next/navigation";
import { obtenerSesionActual } from "./sesionActual";

// Para las páginas de /admin. El layout también lo revisa, pero en una
// navegación parcial Next.js puede no volver a ejecutarlo: cada página que lee
// datos de todos los clientes comprueba el rol por su cuenta.
export async function exigirPlataforma() {
  const sesion = await obtenerSesionActual();
  if (!sesion) redirect("/login");
  if (sesion.rol !== "PLATFORM_ADMIN") redirect("/dashboard");
  return sesion;
}

// Para Server Actions: null si el usuario no es de plataforma.
export async function sesionPlataforma() {
  const sesion = await obtenerSesionActual();
  return sesion?.rol === "PLATFORM_ADMIN" ? sesion : null;
}

export const SOLO_PLATAFORMA = { error: "Solo un usuario de plataforma puede hacer esto." };
