import type {
  EstadoComprobante,
  EstadoHomologacion,
  RolUsuario,
  TipoComprobante,
} from "@/generated/prisma/enums";

export const NOMBRE_TIPO: Record<TipoComprobante, string> = {
  FACTURA: "Factura",
  BOLETA: "Boleta",
  NOTA_CREDITO: "Nota de crédito",
  NOTA_DEBITO: "Nota de débito",
  GUIA_REMISION_REMITENTE: "Guía de remisión",
};

export const NOMBRE_ESTADO: Record<EstadoComprobante, string> = {
  BORRADOR: "Borrador",
  FIRMADO: "Sin enviar",
  ENVIADO: "En proceso",
  ACEPTADO: "Aceptado",
  OBSERVADO: "Observado",
  RECHAZADO: "Rechazado",
  ANULADO: "Anulado",
};

export const NOMBRE_HOMOLOGACION: Record<EstadoHomologacion, string> = {
  PENDIENTE: "Pendiente",
  EN_BETA: "En pruebas",
  HOMOLOGADO: "Homologado",
};

export const NOMBRE_ROL: Record<RolUsuario, string> = {
  PLATFORM_ADMIN: "Plataforma",
  TENANT_ADMIN: "Administrador",
  OPERADOR: "Operador",
  LECTURA: "Solo lectura",
};

export const NOMBRE_AMBIENTE = { BETA: "Pruebas (Beta)", PRODUCCION: "Producción" } as const;

const NOMBRE_DOC_IDENTIDAD: Record<string, string> = {
  "0": "Doc. no domiciliado",
  "1": "DNI",
  "4": "Carnet ext.",
  "6": "RUC",
  "7": "Pasaporte",
  A: "Céd. diplomática",
};

export function documentoIdentidad(tipoDoc: string | null, numDoc: string | null): string {
  if (!tipoDoc || tipoDoc === "-") return "Sin documento";
  return `${NOMBRE_DOC_IDENTIDAD[tipoDoc] ?? tipoDoc} ${numDoc ?? ""}`.trim();
}

export const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
