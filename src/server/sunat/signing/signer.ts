import { SignedXml } from "xml-crypto";

// Perfil de firma exigido por SUNAT para SEE-SFS: C14N "plano" (no exclusive)
// y SHA-1 — no es una elección nuestra, SUNAT todavía lo exige así pese a que
// SHA-1 es un algoritmo débil para otros usos.
const CANONICALIZATION_ALGORITHM = "http://www.w3.org/TR/2001/REC-xml-c14n-20010315";
const DIGEST_ALGORITHM = "http://www.w3.org/2000/09/xmldsig#sha1";
const SIGNATURE_ALGORITHM = "http://www.w3.org/2000/09/xmldsig#rsa-sha1";

// Debe coincidir con el URI="#SignatureSP" que dejamos en cac:Signature al
// construir el XML (ver server/sunat/ubl/comun.ts#firmaPlaceholder).
const SIGNATURE_ID = "SignatureSP";

// El nodo ext:ExtensionContent (dentro de ext:UBLExtensions/ext:UBLExtension)
// es el único de todo el documento — ahí exactamente exige SUNAT la firma.
const XPATH_EXTENSION_CONTENT = "//*[local-name(.)='ExtensionContent']";

export function firmarXml(xml: string, privateKeyPem: string, certificatePem: string): string {
  const sig = new SignedXml({
    privateKey: privateKeyPem,
    publicCert: certificatePem,
    signatureAlgorithm: SIGNATURE_ALGORITHM,
    canonicalizationAlgorithm: CANONICALIZATION_ALGORITHM,
  });

  sig.addReference({
    xpath: "/*",
    isEmptyUri: true,
    transforms: ["http://www.w3.org/2000/09/xmldsig#enveloped-signature", CANONICALIZATION_ALGORITHM],
    digestAlgorithm: DIGEST_ALGORITHM,
  });

  sig.computeSignature(xml, {
    prefix: "ds",
    attrs: { Id: SIGNATURE_ID },
    location: {
      reference: XPATH_EXTENSION_CONTENT,
      action: "append",
    },
  });

  return sig.getSignedXml();
}

// Extrae el DigestValue de la referencia firmada — solo para guardarlo como
// dato de auditoría propio (Comprobante.hashDigest); SUNAT no lo requiere
// como campo separado, va embebido en la firma.
export function extraerDigestValue(xmlFirmado: string): string | null {
  const match = /<ds:DigestValue>([^<]+)<\/ds:DigestValue>/.exec(xmlFirmado);
  return match?.[1] ?? null;
}
