import { prisma } from "@/server/db/client";
import { verifyPassword } from "@/lib/auth/password";

export async function autenticar(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.activo) return null;
  if (!verifyPassword(password, user.passwordHash)) return null;
  return user;
}
