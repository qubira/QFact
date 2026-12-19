"use client";

import { reenviarComprobanteAction } from "./actions";

export function ReenviarButton({ id, esBorrador = false }: { id: string; esBorrador?: boolean }) {
  const accionConId = reenviarComprobanteAction.bind(null, id);

  return (
    <form action={accionConId}>
      <button
        type="submit"
        className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm text-amber-900 hover:bg-amber-100"
      >
        {esBorrador ? "Firmar y enviar a SUNAT" : "Reintentar envío a SUNAT"}
      </button>
    </form>
  );
}
