import { resolverEmisorPorApiKey } from "@/server/tenants/apiKeys";

export class ApiAuthError extends Error {}

// Autenticación de la API REST (distinta de la sesión de cookie del panel):
// header "Authorization: Bearer qf_...".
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

  return emisor;
}
