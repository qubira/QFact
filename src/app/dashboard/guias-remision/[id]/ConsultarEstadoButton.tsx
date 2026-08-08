"use client";

import { consultarEstadoGuiaRemisionAction } from "./actions";

export function ConsultarEstadoButton({ id }: { id: string }) {
  const accionConId = consultarEstadoGuiaRemisionAction.bind(null, id);

  return (
    <form action={accionConId}>
      <button
        type="submit"
        className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm text-amber-900 hover:bg-amber-100"
      >
        Consultar estado
      </button>
    </form>
  );
}
