# API REST v1

Autenticación: header `Authorization: Bearer <api_key>` (no la sesión de
cookie del panel — eso es solo para el navegador). Las API keys se generan
y revocan desde `/dashboard/api-keys` (o por script con `server/tenants/apiKeys.ts`).

- `POST /api/v1/comprobantes` — crea, firma y envía a SUNAT en una sola
  llamada. Devuelve 201 con el estado resultante (puede ser RECHAZADO si
  SUNAT lo rechazó — eso no es un error de la API, es una respuesta válida).
  Para Nota de Crédito/Débito, requiere además `documentoReferenciaId`
  (id de un comprobante ACEPTADO del mismo emisor) y `motivoNota` (código
  catálogo 09/10).
- `GET /api/v1/comprobantes?limit=20` — lista los comprobantes del emisor.
- `GET /api/v1/comprobantes/:id` — detalle con ítems.
- `GET /api/v1/comprobantes/:id/pdf` — representación impresa.

- `POST /api/v1/guias-remision` — crea, firma y envía una Guía de Remisión
  Remitente. El envío es **asíncrono** (SUNAT lo procesa por ticket, no
  devuelve el CDR al toque) — puede volver `201` con `estado: "ENVIADO"` y
  sin `cdrCodigoRespuesta` todavía; hay que consultar el detalle después
  para ver si ya se resolvió.
- `GET /api/v1/guias-remision?limit=20` — lista las guías del emisor.
- `GET /api/v1/guias-remision/:id` — detalle con ítems y estado del ticket.
- `GET /api/v1/guias-remision/:id/pdf` — representación impresa.

Errores: `401` (sin API key / inválida), `400` (body inválido), `404` (no
encontrado o de otro emisor), `422` (error de dominio — límite mensual
superado, serie inexistente, referencia inválida, etc.), `429` (rate limit
— 60 solicitudes/minuto por emisor, header `Retry-After` con los segundos
de espera), `500` (error inesperado).

Rate limit implementado en memoria (`server/api/rateLimiter.ts`) — válido
para una sola instancia de servidor. Si en algún momento se escala a varias
instancias en paralelo, hay que migrarlo a un store compartido (Redis/Upstash).
