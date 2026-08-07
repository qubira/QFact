import { prisma } from "@/server/db/client";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

export class PasswordActualIncorrectaError extends Error {}

// El propio usuario cambia su contraseña — exige la actual (a diferencia
// del reseteo por un admin, que no la conoce). Limpia debeCambiarPassword,
// así que también sirve para completar el flujo forzado tras un alta/reseteo.
export async function cambiarPasswordPropia(userId: string, passwordActual: string, passwordNueva: string) {
  const usuario = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

  if (!verifyPassword(passwordActual, usuario.passwordHash)) {
    throw new PasswordActualIncorrectaError("La contraseña actual no es correcta");
  }

  return prisma.user.update({
    where: { id: userId },
    data: { passwordHash: hashPassword(passwordNueva), debeCambiarPassword: false },
  });
}
