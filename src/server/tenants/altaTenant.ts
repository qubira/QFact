import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import { TipoComprobante } from "@/generated/prisma/client";
import { hashPassword } from "@/lib/auth/password";
import { generarPasswordTemporal } from "./usuarios";

// Series por defecto al dar de alta un emisor — mismo criterio que
// prisma/seed.ts. El tenant puede crear series adicionales después desde
// /dashboard/emisor (ver server/tenants/series.ts).
const SERIES_POR_TIPO: Record<TipoComprobante, string> = {
  [TipoComprobante.FACTURA]: "F001",
  [TipoComprobante.BOLETA]: "B001",
  [TipoComprobante.NOTA_CREDITO]: "FC01",
  [TipoComprobante.NOTA_DEBITO]: "FD01",
  [TipoComprobante.GUIA_REMISION_REMITENTE]: "T001",
};

const emisorSchema = z.object({
  ruc: z.string().regex(/^\d{11}$/, "El RUC debe tener 11 dígitos"),
  razonSocial: z.string().min(1),
  nombreComercialEmisor: z.string().optional(),
  ubigeo: z.string().min(1),
  direccion: z.string().min(1),
});

// Crea un Emisor (en BETA, como corresponde antes de homologar) + series por
// defecto + registros de homologación PENDIENTE — el núcleo que comparten
// altaClienteNuevo (cliente completo) y agregarEmisor (un RUC más para un
// tenant que ya existe).
async function crearEmisorConSeriesYHomologacion(
  tx: Prisma.TransactionClient,
  tenantId: string,
  data: z.infer<typeof emisorSchema>,
) {
  const emisor = await tx.emisor.create({
    data: {
      tenantId,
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

  return emisor;
}

export const altaClienteSchema = z.object({
  nombreComercial: z.string().min(1),
  emailContacto: z.string().email(),
  emailUsuarioAdmin: z.string().email(),
  ...emisorSchema.shape,
});

export type AltaClienteInput = z.infer<typeof altaClienteSchema>;

export interface AltaClienteResultado {
  tenantId: string;
  emisorId: string;
  usuarioAdmin: { email: string; passwordTemporal: string };
}

// Da de alta un cliente nuevo de punta a punta: Tenant + Emisor + series por
// defecto + homologación + el primer usuario TENANT_ADMIN. Todo en una sola
// transacción — si el RUC ya existe (constraint unique), no queda nada a medias.
// Las credenciales SOL y el certificado los carga el propio tenant después
// desde /dashboard/emisor (son secretos que QUBIRA no debería manipular).
export async function altaClienteNuevo(input: AltaClienteInput): Promise<AltaClienteResultado> {
  const data = altaClienteSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: { nombreComercial: data.nombreComercial, emailContacto: data.emailContacto },
    });

    const emisor = await crearEmisorConSeriesYHomologacion(tx, tenant.id, data);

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

export const agregarEmisorSchema = emisorSchema;
export type AgregarEmisorInput = z.infer<typeof agregarEmisorSchema>;

// Agrega un RUC más a un tenant que ya existe — mismo núcleo que
// altaClienteNuevo (Emisor + series + homologación) pero sin crear Tenant
// ni usuario, porque ya existen.
export async function agregarEmisor(tenantId: string, input: AgregarEmisorInput) {
  const data = agregarEmisorSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    return crearEmisorConSeriesYHomologacion(tx, tenant.id, data);
  });
}
