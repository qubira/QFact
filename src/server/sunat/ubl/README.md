# Generación XML UBL 2.1

Builders de XML UBL 2.1 conformes a SEE-SFS, uno por tipo de comprobante
(factura, boleta, notaCredito, notaDebito) sobre una base común.

Input tipado y validado con zod (`ComprobanteInput`) antes de construir el XML.
Construcción con `xmlbuilder2` (namespaces cac/cbc/ext/sac).

No depende de Next.js ni de Prisma directamente — recibe datos ya resueltos.

Los 4 tipos de comprobante (Factura, Boleta, Nota de Crédito, Nota de Débito)
están **confirmados ACEPTADOS contra SUNAT Beta real** con el RUC
10764275981. Dos hallazgos de esa validación, ya corregidos:

- `cbc:TaxExemptionReasonCode` es obligatorio en toda `cac:TaxCategory`
  (gravada o no), no solo en las exoneradas.
- El total de Nota de Débito va en `cac:RequestedMonetaryTotal`, no en
  `cac:LegalMonetaryTotal` (que sí usan Invoice y CreditNote) — el XSD de
  `DebitNote-2` lo exige con ese nombre.
- Toda línea de detalle (Factura/Boleta/NC/ND) necesita
  `cac:PricingReference/cac:AlternativeConditionPrice` con el precio unitario
  incluyendo IGV — sin esto, Nota de Débito es rechazada (error 3270,
  confirmado contra la guía oficial SUNAT de Nota de Débito UBL 2.1).

## Guía de Remisión Remitente — protocolo cambiado a mitad de camino, bloqueada en la autenticación real

`guiaRemision.ts` (`DespatchAdvice`) tuvo una historia de tres rondas reales
contra SUNAT Beta (RUC 10764275981) antes de descubrir que el protocolo
entero estaba mal:

1. **Fault 306** ("No se puede leer/parsear el archivo XML") — la primera
   versión del XML tenía varios elementos mal ubicados (`cbc:CustomerAssignedAccountID`
   en vez de `cac:Party/cac:PartyIdentification/cbc:ID`, `cac:OriginAddress`
   como hijo directo de `cac:Shipment` en vez de anidado en
   `cac:Delivery/cac:Despatch/cac:DespatchAddress`, la placa del vehículo en
   `cac:ShipmentStage` en vez de `cac:TransportHandlingUnit`). Corregido
   comparando contra la plantilla real de Greenter (librería PHP de
   referencia del ecosistema, con miles de emisores en producción).
2. **Fault 2112** ("CustomizationID - La version del documento no es
   correcta") — `cbc:CustomizationID` debía ser `"1.0"`, no `"2.0"` como
   Invoice/CreditNote/DebitNote. Corregido.
3. **Fault 1085** ("Debe enviar las guias de remision por el nuevo sistema
   de recepcion de guias electronicas") — **SUNAT dio de baja el billService
   SOAP para Guía de Remisión.** No es un problema del XML: hay que usar un
   protocolo completamente distinto.

### El protocolo correcto: REST + OAuth2

Implementado en `server/sunat/gre/client.ts`, confirmado contra el manual
oficial de SUNAT ("Manual de servicios web — Plataforma nueva GRE") y contra
el código fuente real de `thegreenter/gre-api`. El XML de `guiaRemision.ts`
sigue siendo el mismo `DespatchAdvice` (ya corregido en los puntos 1 y 2) —
lo que cambió es cómo se transporta: se zipea y se manda por HTTPS/JSON con
un token Bearer, no por SOAP.

**Estado real, verificado por conectividad (no solo DNS) desde esta
máquina:**
- Los hosts de Producción (`api-seguridad.sunat.gob.pe`,
  `api-cpe.sunat.gob.pe`) responden bien.
- El host de contenido de Beta (`api-cpe-test.sunat.gob.pe`) responde, pero
  con un certificado TLS autofirmado — típico de un sandbox, pero Node lo
  rechaza por defecto. Probarlo en vivo requeriría confiar explícitamente en
  ese certificado (no se automatiza acá por seguridad).
- No existe un host de auth separado para Beta — las credenciales OAuth2 son
  a nivel de cuenta/RUC, no de ambiente, así que Beta usa el mismo host de
  auth que Producción.

**Lo que falta y por qué no se pudo cerrar:** un envío real necesita
`client_id`/`client_secret` de la API SUNAT, que se generan **una sola vez**
desde el menú SOL del RUC (`Credenciales de API SUNAT`) con el login real
del contribuyente — no es algo que se pueda automatizar ni adivinar. Sin
esas credenciales reales, no se puede confirmar que el flujo completo
(token → envío → consulta de ticket → CDR) funcione de punta a punta.

**Para retomar esto:** entrar a SUNAT SOL con el RUC 10764275981, generar las
credenciales de API, cargarlas en el panel (Emisor › Credenciales de API
SUNAT) y volver a intentar el envío desde `/dashboard/guias-remision`.
