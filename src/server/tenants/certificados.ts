import { prisma } from "@/server/db/client";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { cifrarSecreto, descifrarSecreto, descifrarSecretoUtf8 } from "./crypto";
import { parsearPfx, type CertificadoParseado } from "@/server/sunat/signing/parsePfx";

export interface RegistrarCertificadoInput {
  emisorId: string;
  pfx: Buffer;
  password: string;
  // Si no se indica, se toma el emisor que figura en el propio certificado.
  entidadCertificadora?: string;
}

// Cifra y guarda un certificado nuevo, desactivando el anterior (se conserva
// histórico: EmisorCertificado no se borra, solo se marca activo=false).
export async function registrarCertificado(input: RegistrarCertificadoInput) {
  // Falla rápido si el .pfx/contraseña no son válidos, antes de persistir nada.
  // La vigencia se lee del propio certificado: tipeada a mano podía no
  // coincidir, y el panel daba por vigente uno que SUNAT ya rechazaba.
  const certificado = parsearPfx(input.pfx, input.password);
  if (certificado.validoHasta < new Date()) {
    throw new Error(`Ese certificado venció el ${formatearFechaPeru(certificado.validoHasta)}. Sube uno vigente.`);
  }

  const pfxCifrado = cifrarSecreto(input.pfx);
  const passwordCifrada = cifrarSecreto(input.password);

  return prisma.$transaction(async (tx) => {
    await tx.emisorCertificado.updateMany({
      where: { emisorId: input.emisorId, activo: true },
      data: { activo: false },
    });

    return tx.emisorCertificado.create({
      data: {
        emisorId: input.emisorId,
        pfxCifrado: pfxCifrado.ciphertext,
        passwordCifrada: passwordCifrada.ciphertext,
        keyVersion: pfxCifrado.keyVersion,
        entidadCertificadora: input.entidadCertificadora || certificado.emisor || "No especificada",
        fechaEmision: certificado.validoDesde,
        fechaVencimiento: certificado.validoHasta,
        activo: true,
      },
    });
  });
}

// Solo metadata (nunca el .pfx ni la password) — para mostrar en el panel.
export async function obtenerInfoCertificadoActivo(emisorId: string) {
  return prisma.emisorCertificado.findFirst({
    where: { emisorId, activo: true },
    select: {
      id: true,
      entidadCertificadora: true,
      fechaEmision: true,
      fechaVencimiento: true,
      createdAt: true,
    },
  });
}

// Descifra el certificado activo del emisor y lo deja listo para firmar
// (clave privada + certificado en PEM, solo en memoria).
export async function obtenerCertificadoParaFirma(emisorId: string): Promise<CertificadoParseado> {
  const registro = await prisma.emisorCertificado.findFirst({
    where: { emisorId, activo: true },
  });

  if (!registro) {
    throw new Error(`El emisor ${emisorId} no tiene un certificado digital activo`);
  }

  if (registro.fechaVencimiento < new Date()) {
    throw new Error(`El certificado digital del emisor ${emisorId} venció el ${formatearFechaPeru(registro.fechaVencimiento)}`);
  }

  const pfx = descifrarSecreto(registro.pfxCifrado, registro.keyVersion);
  const password = descifrarSecretoUtf8(registro.passwordCifrada, registro.keyVersion);

  return parsearPfx(pfx, password);
}
