import { z } from "zod";
import { prisma } from "@/server/db/client";
import { TipoComprobante } from "@/generated/prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { generarPasswordTemporal } from "./usuarios";

// Series por defecto al dar de alta un emisor — mismo criterio que
// prisma/seed.ts. El tenant puede desactivarlas o crear otras más adelante
// (todavía no hay UI para eso; ver AGENTS/gap analysis).
const SERIES_POR_TIPO: Record<TipoComprobante, string> = {
  [TipoComprobante.FACTURA]: "F001",
  [TipoComprobante.BOLETA]: "B001",
  [TipoComprobante.NOTA_CREDITO]: "FC01",
  [TipoComprobante.NOTA_DEBITO]: "FD01",
  [TipoComprobante.GUIA_REMISION_REMITENTE]: "T001",
};

export const altaClienteSchema = z.object({
  nombreComercial: z.string().min(1),
  emailContacto: z.string().email(),
  ruc: z.string().regex(/^\d{11}$/, "El RUC debe tener 11 dígitos"),
  razonSocial: z.string().min(1),
  nombreComercialEmisor: z.string().optional(),
  ubigeo: z.string().min(1),
  direccion: z.string().min(1),
  emailUsuarioAdmin: z.string().email(),
});

export type AltaClienteInput = z.infer<typeof altaClienteSchema>;

export interface AltaClienteResultado {
  tenantId: string;
  emisorId: string;
  usuarioAdmin: { email: string; passwordTemporal: string };
}

// Da de alta un cliente nuevo de punta a punta: Tenant + Emisor (en BETA,
// como corresponde antes de homologar) + series por defecto + registros de
// homologación PENDIENTE + el primer usuario TENANT_ADMIN. Todo en una sola
// transacción — si el RUC ya existe (constraint unique), no queda nada a medias.
// Las credenciales SOL y el certificado los carga el propio tenant después
// desde /dashboard/emisor (son secretos que QUBIRA no debería manipular).
export async function altaClienteNuevo(input: AltaClienteInput): Promise<AltaClienteResultado> {
  const data = altaClienteSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: { nombreComercial: data.nombreComercial, emailContacto: data.emailContacto },
    });

    const emisor = await tx.emisor.create({
      data: {
        tenantId: tenant.id,
        ruc: data.ruc,
        razonSocial: data.razonSocial,
        nombreComercial: data.nombreComercialEmisor,
        ubigeo: data.ubigeo,
        direccion: data.direccion,
        ambienteSunat: "BETA",
      },
    });

    for (const [tipoComprobante, serie] of Object.entries(SERIES_POR_TIPO) as [TipoComprobante, string][]) {
      await tx.serie.create({ data: { emisorId: emisor.id, tipoComprobante, serie } });
    }

    for (const tipoComprobante of Object.values(TipoComprobante)) {
      await tx.emisorHomologacion.create({ data: { emisorId: emisor.id, tipoComprobante } });
    }

    const passwordTemporal = generarPasswordTemporal();
    const usuarioAdmin = await tx.user.create({
      data: {
        tenantId: tenant.id,
        email: data.emailUsuarioAdmin,
        passwordHash: hashPassword(passwordTemporal),
        rol: "TENANT_ADMIN",
        debeCambiarPassword: true,
      },
    });

    return {
      tenantId: tenant.id,
      emisorId: emisor.id,
      usuarioAdmin: { email: usuarioAdmin.email, passwordTemporal },
    };
  });
}
