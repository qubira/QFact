import { defineConfig } from "prisma/config";

// Carga .env en desarrollo local cuando dotenv está disponible; en Vercel/CI
// las variables ya vienen inyectadas en process.env.
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("dotenv/config");
} catch {
  // Sin dotenv en entornos de producción puros
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // El CLI (migrate/db pull/studio) usa la conexión DIRECTA de Neon (sin
    // pgbouncer). Se lee desde process.env en vez de env() para que
    // `prisma generate` no falle si DIRECT_URL aún no está presente.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
