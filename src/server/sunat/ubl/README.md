# Generación XML UBL 2.1

Builders de XML UBL 2.1 conformes a SEE-SFS, uno por tipo de comprobante
(factura, boleta, notaCredito, notaDebito) sobre una base común.

Input tipado y validado con zod (`ComprobanteInput`) antes de construir el XML.
Construcción con `xmlbuilder2` (namespaces cac/cbc/ext/sac).

No depende de Next.js ni de Prisma directamente — recibe datos ya resueltos.
