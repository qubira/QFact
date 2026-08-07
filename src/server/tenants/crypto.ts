import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { env } from "@/lib/env";

// Envelope encryption de secretos por emisor (credenciales SOL, .pfx).
// Ver estrategia de rotación por keyVersion en README.md de este módulo.
//
// Regla dura: ninguna función de este archivo debe loguear plaintext ni la
// Master Key. Los errores solo exponen el número de versión.

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function resolveMasterKey(keyVersion: number): Buffer {
  const raw = env.masterKeys[keyVersion];
  if (!raw) {
    throw new Error(`No hay Master Key configurada para la versión ${keyVersion}`);
  }
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) {
    throw new Error(`La Master Key versión ${keyVersion} debe tener 32 bytes (AES-256)`);
  }
  return key;
}

export interface SecretoCifrado {
  // Uint8Array<ArrayBuffer> concreto (no Buffer<ArrayBufferLike>) para que
  // encaje sin fricción de tipos con los campos Bytes que espera Prisma.
  // Buffer.concat en Node siempre respalda sobre un ArrayBuffer real, nunca
  // un SharedArrayBuffer, así que el cast es seguro.
  ciphertext: Uint8Array<ArrayBuffer>;
  keyVersion: number;
}

// Formato del buffer: [iv (12) | authTag (16) | datos cifrados]
export function cifrarSecreto(plaintext: string | Uint8Array): SecretoCifrado {
  const keyVersion = env.masterKeyActiveVersion;
  const key = resolveMasterKey(keyVersion);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const data = typeof plaintext === "string" ? Buffer.from(plaintext, "utf8") : plaintext;
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: Buffer.concat([iv, authTag, encrypted]) as Uint8Array<ArrayBuffer>,
    keyVersion,
  };
}

export function descifrarSecreto(ciphertext: Uint8Array, keyVersion: number): Buffer {
  const key = resolveMasterKey(keyVersion);
  const iv = ciphertext.subarray(0, IV_LENGTH);
  const authTag = ciphertext.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const encrypted = ciphertext.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

export function descifrarSecretoUtf8(ciphertext: Uint8Array, keyVersion: number): string {
  return descifrarSecreto(ciphertext, keyVersion).toString("utf8");
}
