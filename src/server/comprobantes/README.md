# Comprobantes (emisión)

Módulo no contemplado en la lista inicial de carpetas — se agregó porque la
creación del `Comprobante` (asignación atómica de correlativo, cálculo de
totales, conteo mensual) necesita un lugar propio, distinto de `tenants`
(que gestiona al emisor) y de `sunat` (que más adelante toma el `Comprobante`
ya creado para generar el XML, firmarlo y enviarlo).

- `calculos.ts`: cálculo de totales (subtotal/IGV/total) por comprobante e ítem.
- `crearComprobante.ts`: caso de uso principal — valida input, reserva el
  siguiente correlativo de la serie, registra el conteo mensual (límite
  SEE-SFS) y persiste todo en una sola transacción.
- `obtenerParaXml.ts`: mapea un Comprobante ya persistido (con items + emisor)
  al DTO que espera `server/sunat/ubl`.
- `firmarComprobante.ts`: BORRADOR → FIRMADO (genera XML, firma con el
  certificado del emisor).
- `enviarComprobante.ts`: FIRMADO → ENVIADO → ACEPTADO/RECHAZADO/OBSERVADO
  (envía por SOAP a SEE-SFS, procesa el CDR). Aplica el gate de homologación
  antes de enviar a Producción.

Validado de punta a punta contra el ambiente Beta real de SUNAT con el RUC
10764275981 (certificado de prueba autofirmado, solo para probar la mecánica).
