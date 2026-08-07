"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { autenticar } from "@/server/auth/login";
import { COOKIE_NAME, crearSessionToken } from "@/lib/auth/session";

export interface LoginState {
  error?: string;
}

export async function loginAction(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/dashboard");

  if (!email || !password) {
    return { error: "Completa email y contraseña" };
  }

  const user = await autenticar(email, password);
  if (!user) {
    return { error: "Credenciales inválidas" };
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

  // Sin un "next" explícito (ej. login directo, no un redirect desde una
  // ruta protegida), el destino depende del rol — un PLATFORM_ADMIN no tiene
  // tenantId y /dashboard es un callejón sin salida para esa cuenta.
  const destinoPorDefecto = user.rol === "PLATFORM_ADMIN" ? "/admin" : "/dashboard";
  redirect(next.startsWith("/") ? next : destinoPorDefecto);
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  redirect("/login");
}
