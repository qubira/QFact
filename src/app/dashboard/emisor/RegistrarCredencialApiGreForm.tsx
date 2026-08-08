"use client";

import { useActionState } from "react";
import { registrarCredencialApiGreAction, type RegistrarCredencialApiGreState } from "./actions";

const initialState: RegistrarCredencialApiGreState = {};

export function RegistrarCredencialApiGreForm() {
  const [state, formAction, pending] = useActionState(registrarCredencialApiGreAction, initialState);

  return (
    <form action={formAction} className="space-y-3">
      <p className="text-sm font-medium text-gray-700">Configurar credenciales de API SUNAT</p>
      <p className="text-xs text-gray-500">
        Se generan una sola vez en el menú SOL de SUNAT, bajo &quot;Credenciales de API SUNAT&quot; — necesarias
        específicamente para enviar Guías de Remisión (usan un sistema distinto al de Factura/Boleta).
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-gray-500">client_id</label>
          <input
            type="text"
            name="clientId"
            required
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500">client_secret</label>
          <input
            type="password"
            name="clientSecret"
            required
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
        </div>
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="text-sm text-green-700">Credenciales de API guardadas.</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Guardando..." : "Guardar credenciales"}
      </button>
    </form>
  );
}
