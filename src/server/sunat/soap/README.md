# Cliente SOAP SEE-SFS

Comunicación con los web services SOAP de SUNAT: billService (envío) y
getStatus/getStatusAR (consulta).

- Envelope SOAP + WS-Security UsernameToken armado a mano (xmlbuilder2 + fetch),
  no con la librería genérica `soap` de npm.
- `usuario_sol` = RUC + usuario secundario SOL (convención SUNAT).
- Zip/unzip de payloads con `jszip`.
- Los cuatro tipos de comprobante (Factura, Boleta, Nota de Crédito, Nota de
  Débito) van por `sendBill` — síncrono, CDR inmediato. **Confirmado contra
  Beta real** con el RUC 10764275981: a diferencia de otras modalidades SUNAT
  (PSE/OSE) donde Boleta suele ir por resumen diario, en SEE-SFS también se
  envía individual y síncrona. `sendSummary`/`getStatus` quedan implementados
  por si se necesitan más adelante (por ejemplo, para consolidar Boletas de
  bajo monto), pero no son parte del flujo principal.
- Ambiente (Beta/Producción) resuelto por emisor, no global — ver `Emisor.ambienteSunat`
  y `EmisorHomologacion` en el esquema de datos.
- Operaciones, SOAPAction y forma de los mensajes verificados contra el WSDL real
  de Beta (`billService?wsdl` + `billService?ns1.wsdl` + `billService.xsd2.xsd`):
  la operación de re-consulta de CDR se llama **`getStatusAR`** en el WSDL de SUNAT,
  no "getStatusCdr" (nombre que solo se usa informalmente en la documentación).
