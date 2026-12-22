// Genera una contraseña temporal nueva para un usuario del panel. La anterior
// deja de funcionar y al ingresar se le pedirá elegir una propia.
//
//   npm run password -- correo@ejemplo.com

import "dotenv/config";
import { prisma } from "@/server/db/client";
import { hashPassword } from "@/lib/auth/password";
import { generarPasswordTemporal } from "@/server/tenants/usuarios";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Falta el email. Uso: npm run password -- correo@ejemplo.com");

  const password = generarPasswordTemporal();
  const { count } = await prisma.user.updateMany({
    where: { email },
    data: { passwordHash: hashPassword(password), debeCambiarPassword: true },
  });
  if (count === 0) throw new Error(`No existe un usuario con el email ${email}`);
  console.log(`Contraseña temporal de ${email}: ${password}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
