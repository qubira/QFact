import { SignJWT, jwtVerify } from "jose";

// Lee AUTH_SECRET directo de process.env (no de @/lib/env) a propósito: este
// módulo lo importa el middleware, que corre en Edge runtime — no queremos
// que el middleware dependa (ni falle) por variables de entorno que no le
// conciernen (DATABASE_URL, SUNAT_*, etc.), solo por las que sí necesita.
function resolverSecreto(): Uint8Array {
  const secreto = process.env.AUTH_SECRET;
  if (!secreto || secreto.length < 32) {
    throw new Error("AUTH_SECRET no está configurado o tiene menos de 32 caracteres");
  }
  return new TextEncoder().encode(secreto);
}

const ALGORITMO = "HS256";
const COOKIE_NAME = "qf_session";
const DURACION = "7d";

export interface SesionPayload {
  userId: string;
  tenantId: string | null;
  rol: string;
  email: string;
  debeCambiarPassword: boolean;
}

export async function crearSessionToken(payload: SesionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: ALGORITMO })
    .setIssuedAt()
    .setExpirationTime(DURACION)
    .sign(resolverSecreto());
}

export async function verificarSessionToken(token: string): Promise<SesionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, resolverSecreto(), { algorithms: [ALGORITMO] });
    if (typeof payload.userId !== "string" || typeof payload.rol !== "string" || typeof payload.email !== "string") {
      return null;
    }
    return {
      userId: payload.userId,
      tenantId: typeof payload.tenantId === "string" ? payload.tenantId : null,
      rol: payload.rol,
      email: payload.email,
      debeCambiarPassword: payload.debeCambiarPassword === true,
    };
  } catch {
    return null;
  }
}

export { COOKIE_NAME };
