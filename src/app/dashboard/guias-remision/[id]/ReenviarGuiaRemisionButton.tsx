"use client";

import { reenviarGuiaRemisionAction } from "./actions";

export function ReenviarGuiaRemisionButton({ id }: { id: string }) {
  const accionConId = reenviarGuiaRemisionAction.bind(null, id);

  return (
    <form action={accionConId}>
      <button
        type="submit"
        className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm text-amber-900 hover:bg-amber-100"
      >
        Reintentar envío a SUNAT
      </button>
    </form>
  );
}
