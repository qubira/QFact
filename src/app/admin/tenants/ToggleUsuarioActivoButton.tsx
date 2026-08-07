"use client";

import { alternarActivoUsuarioAction } from "./actions";

export function ToggleUsuarioActivoButton({
  userId,
  tenantId,
  activo,
}: {
  userId: string;
  tenantId: string;
  activo: boolean;
}) {
  const accionConDatos = alternarActivoUsuarioAction.bind(null, userId, tenantId, !activo);

  return (
    <form action={accionConDatos} className="inline">
      <button type="submit" className="text-xs text-gray-500 underline hover:text-gray-900">
        {activo ? "Desactivar" : "Activar"}
      </button>
    </form>
  );
}
