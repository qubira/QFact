# Firma digital XMLDSig

Firma el XML UBL generado con el certificado .pfx del emisor correspondiente.

- `node-forge`: parseo del .pfx (PKCS#12) en memoria, nunca a disco.
- `xml-crypto`: firma XMLDSig enveloped dentro de ext:UBLExtension/ext:ExtensionContent,
  perfil exigido por SUNAT (C14N, SHA-1).

El certificado y su password llegan ya descifrados desde `server/tenants` (envelope
encryption) — este módulo no conoce el mecanismo de cifrado en reposo.
