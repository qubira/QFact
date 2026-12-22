import { prisma } from "@/server/db/client";
import { verifyPassword } from "@/lib/auth/password";

export async function autenticar(email: string, password: string) {
  // Los emails no distinguen mayúsculas: "Ana@x.pe" y "ana@x.pe" son la misma persona.
  const user = await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
  if (!user || !user.activo) return null;
  if (!verifyPassword(password, user.passwordHash)) return null;
  return user;
}
