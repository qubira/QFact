import { z } from "zod";

const rawEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().min(1),
  MASTER_KEY_ACTIVE_VERSION: z
    .string()
    .regex(/^\d+$/, "MASTER_KEY_ACTIVE_VERSION debe ser un entero")
    .transform(Number),
  SUNAT_BETA_ENDPOINT: z.string().url(),
  SUNAT_PROD_ENDPOINT: z.string().url(),
  // Guía de Remisión Remitente NO usa billService (SOAP) — SUNAT lo dio de
  // baja para GRE (confirmado con un rechazo real, fault 1085: "Debe enviar
  // las guias de remision por el nuevo sistema de recepcion"). Usa la API
  // REST + OAuth2 nueva, con hosts propios. Ver server/sunat/gre/client.ts.
  SUNAT_GRE_AUTH_BETA_ENDPOINT: z.string().url(),
  SUNAT_GRE_AUTH_PROD_ENDPOINT: z.string().url(),
  SUNAT_GRE_API_BETA_ENDPOINT: z.string().url(),
  SUNAT_GRE_API_PROD_ENDPOINT: z.string().url(),
  SUNAT_BETA_USUARIO_SOL: z.string().min(1),
  SUNAT_BETA_CLAVE_SOL: z.string().min(1),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET debe tener al menos 32 caracteres"),
});

const parsed = rawEnvSchema.parse(process.env);

// Master Keys por versión: MASTER_KEY_V1, MASTER_KEY_V2, ... — ver estrategia
// de rotación en src/server/tenants/README.md.
function collectMasterKeys(): Record<number, string> {
  const keys: Record<number, string> = {};
  for (const [name, value] of Object.entries(process.env)) {
    const match = /^MASTER_KEY_V(\d+)$/.exec(name);
    if (match && value) {
      keys[Number(match[1])] = value;
    }
  }
  return keys;
}

const masterKeys = collectMasterKeys();

if (!masterKeys[parsed.MASTER_KEY_ACTIVE_VERSION]) {
  throw new Error(
    `MASTER_KEY_ACTIVE_VERSION=${parsed.MASTER_KEY_ACTIVE_VERSION} pero no existe la variable MASTER_KEY_V${parsed.MASTER_KEY_ACTIVE_VERSION}`,
  );
}

export const env = {
  nodeEnv: parsed.NODE_ENV,
  databaseUrl: parsed.DATABASE_URL,
  directUrl: parsed.DIRECT_URL,
  masterKeyActiveVersion: parsed.MASTER_KEY_ACTIVE_VERSION,
  masterKeys,
  sunat: {
    betaEndpoint: parsed.SUNAT_BETA_ENDPOINT,
    prodEndpoint: parsed.SUNAT_PROD_ENDPOINT,
    gre: {
      authBetaEndpoint: parsed.SUNAT_GRE_AUTH_BETA_ENDPOINT,
      authProdEndpoint: parsed.SUNAT_GRE_AUTH_PROD_ENDPOINT,
      apiBetaEndpoint: parsed.SUNAT_GRE_API_BETA_ENDPOINT,
      apiProdEndpoint: parsed.SUNAT_GRE_API_PROD_ENDPOINT,
    },
    betaUsuarioSol: parsed.SUNAT_BETA_USUARIO_SOL,
    betaClaveSol: parsed.SUNAT_BETA_CLAVE_SOL,
  },
  auth: {
    secret: parsed.AUTH_SECRET,
  },
};
