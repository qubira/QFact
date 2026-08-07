import { EstadoComprobante } from "@/generated/prisma/client";

const ESTILOS: Record<EstadoComprobante, string> = {
  BORRADOR: "bg-gray-100 text-gray-700",
  FIRMADO: "bg-blue-100 text-blue-700",
  ENVIADO: "bg-blue-100 text-blue-700",
  ACEPTADO: "bg-green-100 text-green-700",
  OBSERVADO: "bg-yellow-100 text-yellow-800",
  RECHAZADO: "bg-red-100 text-red-700",
  ANULADO: "bg-gray-100 text-gray-500",
};

export function EstadoBadge({ estado }: { estado: EstadoComprobante }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${ESTILOS[estado]}`}>{estado}</span>
  );
}
