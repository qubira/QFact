import { resolverEmisorPorApiKey } from "@/server/tenants/apiKeys";
import { verificarRateLimit } from "@/server/api/rateLimiter";

export class ApiAuthError extends Error {}

export class RateLimitExceededError extends Error {
  constructor(public readonly reintentarEnSegundos: number) {
    super(`Demasiadas solicitudes — reintentar en ${reintentarEnSegundos}s`);
    this.name = "RateLimitExceededError";
  }
}

// Autenticación de la API REST (distinta de la sesión de cookie del panel):
// header "Authorization: Bearer qf_...". También aplica el rate limit acá,
// ya que todas las rutas /api/v1/* pasan por esta función primero.
export async function autenticarApiRequest(request: Request) {
  const authHeader = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) {
    throw new ApiAuthError("Falta el header Authorization: Bearer <api_key>");
  }

  const emisor = await resolverEmisorPorApiKey(match[1].trim());
  if (!emisor) {
    throw new ApiAuthError("API key inválida o inactiva");
  }

  // Por emisor, no por API key individual — rotar de key no sirve para
  // esquivar el límite.
  const rateLimit = verificarRateLimit(`emisor:${emisor.id}`);
  if (!rateLimit.permitido) {
    throw new RateLimitExceededError(rateLimit.reintentarEnSegundos);
  }

  return emisor;
}
