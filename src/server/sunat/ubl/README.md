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

## Guía de Remisión Remitente — NO confirmada todavía, pendiente de iterar

A diferencia de los 4 builders de arriba, `guiaRemision.ts` (`DespatchAdvice`)
**todavía no está aceptada por SUNAT**. Usa el mismo protocolo SOAP
`billService` (confirmado, con WS-Security y todo), apunta al endpoint
correcto (`e-beta.sunat.gob.pe/ol-ti-itemision-guia-gem-beta/billService`,
RUC 10764275981), autentica bien y firma bien — pero SUNAT rechaza el XML
con un SOAP Fault `306` ("No se puede leer/parsear el archivo XML"), que no
apunta a un campo específico como sí lo hacían los faults de Factura/NC/ND.

La estructura actual está reconstruida a partir del estándar UBL 2.1 oficial
(Anexo N° 14, R.S. 117-2017/SUNAT — la extracción del PDF vino con columnas
desalineadas, no 100% confiable) más la implementación de referencia más
difundida del ecosistema (Greenter). No hay todavía un envío real ACEPTADO
que confirme el orden/presencia exacta de cada elemento.

Antes de habilitar esto para un cliente real: repetir el ciclo de "mandar a
Beta → leer el fault → corregir" tantas veces como haga falta (fue lo que
tomó 4 rondas para Factura/NC/ND). Sospechosos a revisar primero: el orden
exacto de los elementos hijos de `DespatchAdvice` (los XSD de UBL son
`sequence`, no `all` — un elemento fuera de orden puede leerse como XML
"no parseable" en vez de un error de validación específico), y si el catálogo
09 realmente va tanto en `DespatchAdviceTypeCode` como en el nombre de
archivo del zip.
