"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { COOKIE_NAME, crearSessionToken } from "@/lib/auth/session";
import { cambiarPasswordPropia, PasswordActualIncorrectaError } from "@/server/auth/cambiarPassword";

export interface CambiarPasswordState {
  error?: string;
}

export async function cambiarPasswordAction(
  _prevState: CambiarPasswordState,
  formData: FormData,
): Promise<CambiarPasswordState> {
  const sesion = await obtenerSesionActual();
  if (!sesion) {
    return { error: "Sesión inválida" };
  }

  const passwordActual = String(formData.get("passwordActual") ?? "");
  const passwordNueva = String(formData.get("passwordNueva") ?? "");
  const passwordConfirmar = String(formData.get("passwordConfirmar") ?? "");

  if (passwordNueva.length < 8) {
    return { error: "La nueva contraseña debe tener al menos 8 caracteres" };
  }
  if (passwordNueva !== passwordConfirmar) {
    return { error: "La confirmación no coincide con la nueva contraseña" };
  }

  try {
    await cambiarPasswordPropia(sesion.userId, passwordActual, passwordNueva);
  } catch (error) {
    if (error instanceof PasswordActualIncorrectaError) {
      return { error: error.message };
    }
    return { error: "No se pudo cambiar la contraseña" };
  }

  // El JWT es stateless — hay que reemitirlo para que debeCambiarPassword
  // deje de forzar el redirect a /cuenta en el resto del panel.
  const token = await crearSessionToken({ ...sesion, debeCambiarPassword: false });
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  redirect(sesion.rol === "PLATFORM_ADMIN" ? "/admin" : "/dashboard");
}
