import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // El CLI (migrate/db pull/studio) usa la conexión DIRECTA de Neon (sin
    // pgbouncer) — necesaria para DDL. La app en runtime usa DATABASE_URL
    // (pooleada) directamente en src/server/db/client.ts, no este archivo.
    url: env("DIRECT_URL"),
  },
});
