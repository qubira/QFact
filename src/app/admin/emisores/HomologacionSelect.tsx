"use client";

import type { EstadoHomologacion, TipoComprobante } from "@/generated/prisma/client";
import { actualizarHomologacionAction } from "./actions";

const OPCIONES: EstadoHomologacion[] = ["PENDIENTE", "EN_BETA", "HOMOLOGADO"];

export function HomologacionSelect({
  emisorId,
  tipoComprobante,
  estadoActual,
}: {
  emisorId: string;
  tipoComprobante: TipoComprobante;
  estadoActual: EstadoHomologacion;
}) {
  const accionConDatos = actualizarHomologacionAction.bind(null, emisorId, tipoComprobante);

  return (
    <form action={accionConDatos} className="flex items-center gap-2">
      <select
        name="estado"
        defaultValue={estadoActual}
        className="rounded-md border border-gray-300 px-2 py-1 text-sm text-gray-900"
      >
        {OPCIONES.map((opcion) => (
          <option key={opcion} value={opcion}>
            {opcion}
          </option>
        ))}
      </select>
      <button type="submit" className="text-xs text-gray-500 underline hover:text-gray-900">
        Guardar
      </button>
    </form>
  );
}
