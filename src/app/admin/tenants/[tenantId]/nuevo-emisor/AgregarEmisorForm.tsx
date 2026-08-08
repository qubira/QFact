"use client";

import { useActionState } from "react";
import { agregarEmisorAction, type AgregarEmisorState } from "./actions";

const initialState: AgregarEmisorState = {};

export function AgregarEmisorForm({ tenantId }: { tenantId: string }) {
  const [state, formAction, pending] = useActionState(agregarEmisorAction.bind(null, tenantId), initialState);

  return (
    <form action={formAction} className="max-w-lg space-y-4">
      <div>
        <label className="block text-xs text-gray-500">RUC (11 dígitos)</label>
        <input
          name="ruc"
          required
          maxLength={11}
          pattern="\d{11}"
          className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500">Razón social</label>
        <input
          name="razonSocial"
          required
          className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500">Nombre comercial (opcional)</label>
        <input
          name="nombreComercialEmisor"
          className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500">Ubigeo</label>
        <input
          name="ubigeo"
          required
          placeholder="Ej. 150101"
          className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500">Dirección</label>
        <input
          name="direccion"
          required
          className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Agregando..." : "Agregar RUC"}
      </button>
    </form>
  );
}
