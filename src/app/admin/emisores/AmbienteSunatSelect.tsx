"use client";

import type { AmbienteSunat } from "@/generated/prisma/client";
import { actualizarAmbienteSunatAction } from "./actions";

const OPCIONES: AmbienteSunat[] = ["BETA", "PRODUCCION"];

export function AmbienteSunatSelect({ emisorId, actual }: { emisorId: string; actual: AmbienteSunat }) {
  const accionConId = actualizarAmbienteSunatAction.bind(null, emisorId);

  return (
    <form
      action={accionConId}
      onSubmit={(e) => {
        const seleccionado = new FormData(e.currentTarget).get("ambiente");
        if (
          seleccionado === "PRODUCCION" &&
          !window.confirm(
            "¿Confirmás pasar este emisor a Producción? A partir de ahora los comprobantes homologados se enviarán a SUNAT real, no a Beta.",
          )
        ) {
          e.preventDefault();
        }
      }}
      className="flex items-center gap-2"
    >
      <select
        name="ambiente"
        defaultValue={actual}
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
