"use client";

import { alternarSerieActivaAction } from "./actions";

export function ToggleSerieActivaButton({ id, activo }: { id: string; activo: boolean }) {
  const accionConDatos = alternarSerieActivaAction.bind(null, id, !activo);

  return (
    <form action={accionConDatos} className="inline">
      <button type="submit" className="text-xs text-gray-500 underline hover:text-gray-900">
        {activo ? "Desactivar" : "Activar"}
      </button>
    </form>
  );
}
