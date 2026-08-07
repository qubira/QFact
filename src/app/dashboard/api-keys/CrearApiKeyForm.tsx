"use client";

import { useActionState } from "react";
import { crearApiKeyAction, type CrearApiKeyState } from "./actions";

const initialState: CrearApiKeyState = {};

export function CrearApiKeyForm() {
  const [state, formAction, pending] = useActionState(crearApiKeyAction, initialState);

  return (
    <div className="space-y-3">
      <form action={formAction} className="flex items-end gap-3">
        <div className="flex-1">
          <label className="block text-xs text-gray-500">Nombre</label>
          <input
            name="nombre"
            required
            placeholder="Ej. Integración ERP"
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
        </div>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending ? "Creando..." : "Crear API key"}
        </button>
      </form>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      {state.claveTextoPlano && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
          <p className="font-medium text-amber-900">Guarda esta clave ahora — no se vuelve a mostrar:</p>
          <code className="mt-1 block break-all rounded bg-white px-2 py-1 text-xs text-gray-900">
            {state.claveTextoPlano}
          </code>
        </div>
      )}
    </div>
  );
}
