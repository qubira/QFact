import { EstadoHomologacion } from "@/generated/prisma/client";

const ESTILOS: Record<EstadoHomologacion, string> = {
  PENDIENTE: "bg-gray-100 text-gray-700",
  EN_BETA: "bg-blue-100 text-blue-700",
  HOMOLOGADO: "bg-green-100 text-green-700",
};

export function EstadoHomologacionBadge({ estado }: { estado: EstadoHomologacion }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${ESTILOS[estado]}`}>{estado}</span>
  );
}
