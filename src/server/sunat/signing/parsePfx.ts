import forge from "node-forge";

export interface CertificadoParseado {
  privateKeyPem: string;
  certificatePem: string;
  emisor: string;
  validoDesde: Date;
  validoHasta: Date;
}

// Extrae la clave privada y el certificado de un .pfx (PKCS#12) en memoria.
// No debe escribir nada a disco ni loguear el contenido — quien llama a esto
// ya obtuvo pfxBuffer y password descifrados con server/tenants/crypto.ts.
export function parsearPfx(pfxBuffer: Buffer, password: string): CertificadoParseado {
  let p12: forge.pkcs12.Pkcs12Pfx;
  try {
    const p12Asn1 = forge.asn1.fromDer(pfxBuffer.toString("binary"));
    p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, password);
  } catch {
    // No incluir el error original: puede filtrar detalles del password/pfx.
    throw new Error("No se pudo abrir el .pfx — certificado corrupto o contraseña incorrecta");
  }

  const certBag = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag]?.[0];

  // El bag de la clave privada puede venir "shrouded" (cifrado dentro del p12,
  // el caso normal para .pfx protegidos con password) o sin cifrar.
  const shroudedKeyBag = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[
    forge.pki.oids.pkcs8ShroudedKeyBag
  ]?.[0];
  const plainKeyBag = p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag]?.[0];
  const keyBag = shroudedKeyBag ?? plainKeyBag;

  if (!certBag?.cert || !keyBag?.key) {
    throw new Error("El .pfx no contiene una clave privada y un certificado válidos");
  }

  return {
    privateKeyPem: forge.pki.privateKeyToPem(keyBag.key),
    certificatePem: forge.pki.certificateToPem(certBag.cert),
    emisor: String(
      certBag.cert.issuer.getField("O")?.value ?? certBag.cert.issuer.getField("CN")?.value ?? "",
    ),
    validoDesde: certBag.cert.validity.notBefore,
    validoHasta: certBag.cert.validity.notAfter,
  };
}
