import { z } from "zod";
import { Prisma, RegimenTributario, TipoComprobante } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import { hashPassword } from "@/lib/auth/password";
import { seriesPorDefectoParaRegimen, validarRegimenParaRuc } from "@/server/sunat/regimenes";
import { generarPasswordTemporal } from "./usuarios";

const emisorBaseSchema = z.object({
  ruc: z.string().regex(/^\d{11}$/, "El RUC debe tener 11 dígitos"),
  razonSocial: z.string().min(1, "Escribe la razón social"),
  nombreComercialEmisor: z.string().optional(),
  ubigeo: z.string().regex(/^\d{6}$/, "El ubigeo debe tener 6 dígitos"),
  direccion: z.string().min(1, "Escribe el domicilio fiscal"),
  regimenTributario: z.nativeEnum(RegimenTributario).default(RegimenTributario.RMT),
  categoriaNrus: z.number().int().min(1).max(2).optional().nullable(),
  coeficienteRenta: z.number().min(0).max(1).optional().nullable(),
});

function validarRegimenEnSchema(
  data: { ruc: string; regimenTributario: RegimenTributario },
  ctx: z.RefinementCtx,
) {
  const validacion = validarRegimenParaRuc(data.regimenTributario, data.ruc);
  if (!validacion.valido) {
    ctx.addIssue({
      code: "custom",
      message: validacion.mensaje ?? "Régimen tributario inválido para este RUC",
      path: ["regimenTributario"],
    });
  }
}

export const agregarEmisorSchema = emisorBaseSchema.superRefine(validarRegimenEnSchema);

// Crea un Emisor (en BETA, como corresponde antes de homologar) + series por
// defecto acordes al régimen tributario + registros de homologación PENDIENTE.
async function crearEmisorConSeriesYHomologacion(
  tx: Prisma.TransactionClient,
  tenantId: string,
  data: z.output<typeof emisorBaseSchema>,
) {
  const emisor = await tx.emisor.create({
    data: {
      tenantId,
      ruc: data.ruc,
      razonSocial: data.razonSocial,
      nombreComercial: data.nombreComercialEmisor,
      ubigeo: data.ubigeo,
      direccion: data.direccion,
      regimenTributario: data.regimenTributario,
      categoriaNrus: data.regimenTributario === RegimenTributario.NRUS ? (data.categoriaNrus ?? 1) : null,
      coeficienteRenta:
        data.regimenTributario === RegimenTributario.RMT || data.regimenTributario === RegimenTributario.RG
          ? (data.coeficienteRenta ?? null)
          : null,
      ambienteSunat: "BETA",
    },
  });

  for (const { tipoComprobante, serie } of seriesPorDefectoParaRegimen(data.regimenTributario)) {
    await tx.serie.create({ data: { emisorId: emisor.id, tipoComprobante, serie } });
  }

  for (const tipoComprobante of Object.values(TipoComprobante)) {
    await tx.emisorHomologacion.create({ data: { emisorId: emisor.id, tipoComprobante } });
  }

  return emisor;
}

export const altaClienteSchema = z
  .object({
    nombreComercial: z.string().min(1, "Escribe el nombre comercial"),
    emailContacto: z.string().email("El email de contacto no es válido"),
    emailUsuarioAdmin: z.string().email("El email del administrador no es válido"),
    ...emisorBaseSchema.shape,
  })
  .superRefine(validarRegimenEnSchema);

export type AltaClienteInput = z.input<typeof altaClienteSchema>;

export interface AltaClienteResultado {
  tenantId: string;
  emisorId: string;
  usuarioAdmin: { email: string; passwordTemporal: string };
}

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
        email: data.emailUsuarioAdmin.trim().toLowerCase(),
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

export type AgregarEmisorInput = z.input<typeof agregarEmisorSchema>;

export async function agregarEmisor(tenantId: string, input: AgregarEmisorInput) {
  const data = agregarEmisorSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    return crearEmisorConSeriesYHomologacion(tx, tenant.id, data);
  });
}
