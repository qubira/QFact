# Representación impresa (PDF + QR)

Genera la representación impresa del comprobante, incluyendo el código QR con
el formato de 10 campos que exige SUNAT (Anexo N° 55).

- `qrContent.ts`: arma el contenido del QR (no genera la imagen).
- `generarPdf.ts`: layout A4 con `pdfkit` — encabezado, cliente, ítems,
  totales, monto en letras, imagen QR (`qrcode`) y hash de la firma.

No depende de Prisma — recibe el mismo DTO que `server/sunat/ubl` más el
`hashDigest`. El puente con la base de datos vive en
`server/comprobantes/generarPdf.ts`.

Genera el PDF al vuelo (no se persiste en la base ni en storage todavía) —
para eso hace falta el certificado real firmando, así que por ahora se
regenera en cada request. Si el volumen lo justifica más adelante, cachear
en object storage (no hay uno configurado aún, ver notas de arquitectura).
