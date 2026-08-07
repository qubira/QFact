"use client";

import { alternarPlanActivoAction } from "./actions";

export function TogglePlanActivoButton({ id, activo }: { id: string; activo: boolean }) {
  const accionConDatos = alternarPlanActivoAction.bind(null, id, !activo);

  return (
    <form action={accionConDatos}>
      <button type="submit" className="text-xs text-gray-500 underline hover:text-gray-900">
        {activo ? "Desactivar" : "Activar"}
      </button>
    </form>
  );
}
