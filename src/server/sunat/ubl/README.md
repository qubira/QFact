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
