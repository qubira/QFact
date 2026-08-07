// Prueba el módulo SOAP (envelope WS-Security, zip/unzip, parseo de CDR)
// SIN tocar la red real de SUNAT: mockea global.fetch con una respuesta
// sintética. Sirve para validar la mecánica antes de un intento real
// contra Beta (que requiere confirmación explícita — ver conversación).
//
// Uso: npx tsx src/scripts/probar-soap-offline.ts

import "dotenv/config";
import { SunatSoapClient } from "@/server/sunat/soap/client";
import { zipXml } from "@/server/sunat/soap/zip";
import { parsearCdr, estadoDesdeCdr } from "@/server/sunat/soap/cdr";

const CDR_ACEPTADO = `<?xml version="1.0" encoding="UTF-8"?>
<ar:ApplicationResponse xmlns:ar="urn:oasis:names:specification:ubl:schema:xsd:ApplicationResponse-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ID>1</cbc:ID>
  <cac:DocumentResponse>
    <cac:Response>
      <cbc:ReferenceID>F001-1</cbc:ReferenceID>
      <cbc:ResponseCode>0</cbc:ResponseCode>
      <cbc:Description>La Factura numero F001-1, ha sido aceptada</cbc:Description>
    </cac:Response>
    <cac:DocumentReference><cbc:ID>F001-1</cbc:ID></cac:DocumentReference>
  </cac:DocumentResponse>
</ar:ApplicationResponse>`;

const CDR_OBSERVADO = CDR_ACEPTADO.replace(
  "</cac:Response>",
  "<cbc:Note>El importe en letras no coincide exactamente con el formato sugerido</cbc:Note></cac:Response>",
);

const CDR_RECHAZADO = CDR_ACEPTADO.replace("<cbc:ResponseCode>0</cbc:ResponseCode>", "<cbc:ResponseCode>2335</cbc:ResponseCode>");

async function main() {
  console.log("--- Clasificación de CDR ---");
  console.log("Aceptado:", estadoDesdeCdr(parsearCdr(CDR_ACEPTADO)));
  console.log("Observado:", estadoDesdeCdr(parsearCdr(CDR_OBSERVADO)));
  console.log("Rechazado:", estadoDesdeCdr(parsearCdr(CDR_RECHAZADO)));

  console.log("\n--- Cliente SOAP completo (fetch mockeado) ---");
  const cdrZip = await zipXml("10764275981-01-F001-1", CDR_ACEPTADO);
  const soapResponse = `<?xml version="1.0" encoding="UTF-8"?>
<soap-env:Envelope xmlns:soap-env="http://schemas.xmlsoap.org/soap/envelope/">
  <soap-env:Body>
    <br:sendBillResponse xmlns:br="http://service.sunat.gob.pe">
      <applicationResponse>${cdrZip.toString("base64")}</applicationResponse>
    </br:sendBillResponse>
  </soap-env:Body>
</soap-env:Envelope>`;

  const fetchOriginal = global.fetch;
  let cuerpoEnviado = "";
  global.fetch = (async (_input, init) => {
    cuerpoEnviado = String(init?.body ?? "");
    return new Response(soapResponse, { status: 200 });
  }) as typeof fetch;

  try {
    const client = new SunatSoapClient({
      endpoint: "https://e-beta.sunat.gob.pe/fake-endpoint-solo-para-la-prueba",
      ruc: "10764275981",
      usuarioSol: "MODDATOS",
      claveSol: "MODDATOS",
    });

    const cdrRecibido = await client.sendBill("10764275981-01-F001-1", "<Invoice>xml de prueba</Invoice>");
    console.log("CDR recibido vía sendBill:", cdrRecibido === CDR_ACEPTADO ? "OK — coincide con el original" : "NO coincide");
    console.log(
      "Envelope incluye wsse:UsernameToken:",
      cuerpoEnviado.includes("<wsse:UsernameToken>"),
    );
    console.log(
      "Username = RUC + usuarioSol (10764275981MODDATOS):",
      cuerpoEnviado.includes("<wsse:Username>10764275981MODDATOS</wsse:Username>"),
    );
  } finally {
    global.fetch = fetchOriginal;
  }

  console.log("\n--- SOAP Fault (rechazo a nivel SOAP, ej. RUC no autorizado) ---");
  const soapFault = `<?xml version="1.0" encoding="UTF-8"?>
<soap-env:Envelope xmlns:soap-env="http://schemas.xmlsoap.org/soap/envelope/">
  <soap-env:Body>
    <soap-env:Fault>
      <faultcode>soap-env:Server</faultcode>
      <faultstring>El RUC no está autorizado a enviar comprobantes</faultstring>
    </soap-env:Fault>
  </soap-env:Body>
</soap-env:Envelope>`;

  global.fetch = (async () => new Response(soapFault, { status: 500 })) as typeof fetch;
  try {
    const client = new SunatSoapClient({
      endpoint: "https://e-beta.sunat.gob.pe/fake-endpoint-solo-para-la-prueba",
      ruc: "10764275981",
      usuarioSol: "MODDATOS",
      claveSol: "MODDATOS",
    });
    await client.sendBill("10764275981-01-F001-1", "<Invoice>xml de prueba</Invoice>");
    console.log("ERROR: se esperaba que sendBill lanzara SunatSoapFaultError y no lo hizo");
    process.exitCode = 1;
  } catch (error) {
    const { SunatSoapFaultError } = await import("@/server/sunat/soap/respuesta");
    console.log(
      "sendBill lanzó SunatSoapFaultError:",
      error instanceof SunatSoapFaultError ? `OK — "${error.message}"` : `NO — lanzó ${String(error)}`,
    );
  } finally {
    global.fetch = fetchOriginal;
  }
}

main().catch((error) => {
  console.error("Error en la prueba offline del módulo SOAP:", error);
  process.exitCode = 1;
});
