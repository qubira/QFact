# API REST v1

Autenticación: header `Authorization: Bearer <api_key>` (no la sesión de
cookie del panel — eso es solo para el navegador). Las API keys se generan
por emisor con `server/tenants/apiKeys.ts` (por ahora vía script, no hay
pantalla de gestión todavía).

- `POST /api/v1/comprobantes` — crea, firma y envía a SUNAT en una sola
  llamada. Devuelve 201 con el estado resultante (puede ser RECHAZADO si
  SUNAT lo rechazó — eso no es un error de la API, es una respuesta válida).
- `GET /api/v1/comprobantes?limit=20` — lista los comprobantes del emisor.
- `GET /api/v1/comprobantes/:id` — detalle con ítems.
- `GET /api/v1/comprobantes/:id/pdf` — representación impresa.

Errores: `401` (sin API key / inválida), `400` (body inválido), `404` (no
encontrado o de otro emisor), `422` (error de dominio — límite mensual
superado, serie inexistente, etc.), `500` (error inesperado).
