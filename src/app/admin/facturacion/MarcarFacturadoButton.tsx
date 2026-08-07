"use client";

import { marcarFacturadoAction } from "./actions";

export function MarcarFacturadoButton({ tenantId, anio, mes }: { tenantId: string; anio: number; mes: number }) {
  const accionConDatos = marcarFacturadoAction.bind(null, tenantId, anio, mes);

  return (
    <form action={accionConDatos}>
      <button type="submit" className="text-xs text-gray-500 underline hover:text-gray-900">
        Marcar facturado
      </button>
    </form>
  );
}
