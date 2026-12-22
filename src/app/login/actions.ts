"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { autenticar } from "@/server/auth/login";
import { destinoTrasLogin } from "@/lib/auth/destino";
import { COOKIE_NAME, crearSessionToken } from "@/lib/auth/session";
import { verificarRateLimit } from "@/server/api/rateLimiter";

export interface LoginState {
  error?: string;
}

const INTENTOS_LOGIN_POR_MINUTO = 8;

export async function loginAction(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");

  if (!email || !password) {
    return { error: "Completa email y contraseña" };
  }

  // Frena la fuerza bruta contra una cuenta concreta.
  const limite = verificarRateLimit(`login:${email.toLowerCase()}`, INTENTOS_LOGIN_POR_MINUTO);
  if (!limite.permitido) {
    return { error: `Demasiados intentos. Vuelve a probar en ${limite.reintentarEnSegundos} segundos.` };
  }

  const user = await autenticar(email, password);
  if (!user) {
    return { error: "El email o la contraseña no son correctos" };
  }

  const token = await crearSessionToken({
    userId: user.id,
    tenantId: user.tenantId,
    rol: user.rol,
    email: user.email,
    debeCambiarPassword: user.debeCambiarPassword,
  });

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  if (user.debeCambiarPassword) {
    redirect("/cuenta?forzado=1");
  }

  redirect(destinoTrasLogin(next, user.rol));
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  redirect("/login");
}
