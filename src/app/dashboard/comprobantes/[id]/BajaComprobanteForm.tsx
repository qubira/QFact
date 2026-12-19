"use client";

import { useActionState } from "react";
import { darDeBajaComprobanteAction, type BajaComprobanteState } from "./actions";

const initialState: BajaComprobanteState = {};

export function BajaComprobanteForm({ comprobanteId, numero }: { comprobanteId: string; numero: string }) {
  const accion = darDeBajaComprobanteAction.bind(null, comprobanteId);
  const [state, formAction, pending] = useActionState(accion, initialState);

  function confirmar(e: React.FormEvent<HTMLFormElement>) {
    if (
      !window.confirm(
        `¿Confirmas enviar la Comunicación de Baja (RA) ante SUNAT para anular ${numero}?\n\nEsta acción no se puede revertir.`,
      )
    ) {
      e.preventDefault();
    }
  }

  return (
    <form action={formAction} onSubmit={confirmar} className="space-y-3">
      <div>
        <label className="block text-xs text-gray-600">Motivo de la baja</label>
        <input
          name="motivo"
          required
          minLength={3}
          placeholder="Ej. Error en el RUC o monto facturado"
          className="mt-1 w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-900"
        />
      </div>
      {state.error && <p className="text-xs text-red-600">{state.error}</p>}
      {state.ok && <p className="text-xs text-green-700">Comunicación de baja enviada a SUNAT.</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-800 hover:bg-red-100 disabled:opacity-50"
      >
        {pending ? "Enviando baja a SUNAT..." : "Enviar Comunicación de Baja (RA)"}
      </button>
    </form>
  );
}
