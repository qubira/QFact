# Cliente SOAP SEE-SFS

Comunicación con los web services SOAP de SUNAT: billService (envío) y
getStatus/getStatusAR (consulta).

- Envelope SOAP + WS-Security UsernameToken armado a mano (xmlbuilder2 + fetch),
  no con la librería genérica `soap` de npm.
- `usuario_sol` = RUC + usuario secundario SOL (convención SUNAT).
- Zip/unzip de payloads con `jszip`.
- Dos flujos:
  - Factura / Nota de Crédito / Nota de Débito → `sendBill` (síncrono, CDR inmediato).
  - Boleta → `sendSummary` + `ticket` + `getStatus` (asíncrono, resumen diario) —
    comportamiento a confirmar en homologación Beta con RUC 10764275981.
- Ambiente (Beta/Producción) resuelto por emisor, no global — ver `Emisor.ambienteSunat`
  y `EmisorHomologacion` en el esquema de datos.
- Operaciones, SOAPAction y forma de los mensajes verificados contra el WSDL real
  de Beta (`billService?wsdl` + `billService?ns1.wsdl` + `billService.xsd2.xsd`):
  la operación de re-consulta de CDR se llama **`getStatusAR`** en el WSDL de SUNAT,
  no "getStatusCdr" (nombre que solo se usa informalmente en la documentación).
