// Carga un certificado de PRUEBA (autofirmado, generado con openssl — no
// sirve para SUNAT real) para el emisor sembrado, firma el último
// comprobante creado y valida criptográficamente la firma resultante.
//
// Uso: npx tsx src/scripts/probar-firma.ts <ruta-al-pfx-de-prueba>

import "dotenv/config";
import { readFileSync } from "node:fs";
import { DOMParser } from "@xmldom/xmldom";
import { SignedXml } from "xml-crypto";
import { prisma } from "@/server/db/client";
import { registrarCertificado, obtenerCertificadoParaFirma } from "@/server/tenants/certificados";
import { firmarComprobante } from "@/server/comprobantes/firmarComprobante";

const RUC_PRUEBA = "10764275981";
const PASSWORD_PRUEBA = "test1234";

async function main() {
  const rutaPfx = process.argv[2];
  if (!rutaPfx) {
    throw new Error("Uso: npx tsx src/scripts/probar-firma.ts <ruta-al-pfx-de-prueba>");
  }

  const emisor = await prisma.emisor.findUniqueOrThrow({ where: { ruc: RUC_PRUEBA } });

  await registrarCertificado({
    emisorId: emisor.id,
    pfx: readFileSync(rutaPfx),
    password: PASSWORD_PRUEBA,
    entidadCertificadora: "QUBIRA TEST (autofirmado, no válido para SUNAT)",
    fechaEmision: new Date(),
    fechaVencimiento: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
  });
  console.log("Certificado de prueba registrado (cifrado) para el emisor.");

  const comprobante = await prisma.comprobante.findFirstOrThrow({
    where: { emisorId: emisor.id, estado: "BORRADOR" },
    orderBy: { createdAt: "desc" },
  });

  const firmado = await firmarComprobante(comprobante.id);
  console.log(`Comprobante ${firmado.serie}-${firmado.correlativo} firmado. Estado: ${firmado.estado}`);
  console.log(`hashDigest: ${firmado.hashDigest}`);

  // Verificación criptográfica: se usa el certificado del emisor (el mismo
  // que se acaba de registrar) en vez del que viaja en el propio XML — así
  // la prueba confirma que la firma corresponde a ESE certificado, no solo
  // que el XML es "internamente consistente".
  const certificado = await obtenerCertificadoParaFirma(emisor.id);
  const xmlFirmado = firmado.xmlFirmado ?? "";
  const doc = new DOMParser().parseFromString(xmlFirmado, "text/xml");
  const verificador = new SignedXml({
    publicCert: certificado.certificatePem,
    signatureAlgorithm: "http://www.w3.org/2000/09/xmldsig#rsa-sha1",
  });
  const [signatureNode] = verificador.findSignatures(doc);
  if (!signatureNode) {
    throw new Error("No se encontró ds:Signature en el XML firmado");
  }
  verificador.loadSignature(signatureNode);
  const esValida = verificador.checkSignature(xmlFirmado);
  console.log(`¿Firma criptográficamente válida?: ${esValida}`);

  if (!esValida) {
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error("Error en la prueba de firma:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
