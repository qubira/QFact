"use client";

import { useActionState } from "react";
import { crearPlanAction, type CrearPlanState } from "./actions";

const initialState: CrearPlanState = {};

export function CrearPlanForm() {
  const [state, formAction, pending] = useActionState(crearPlanAction, initialState);

  return (
    <form action={formAction} className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      <div>
        <label className="block text-xs text-gray-500">Nombre</label>
        <input
          name="nombre"
          required
          placeholder="Ej. Básico"
          className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500">Comprobantes incluidos/mes</label>
        <input
          name="comprobantesIncluidosMes"
          type="number"
          min={0}
          required
          className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500">Precio</label>
        <input
          name="precio"
          type="number"
          step="0.01"
          min={0}
          required
          className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500">Precio excedente</label>
        <input
          name="precioExcedente"
          type="number"
          step="0.01"
          min={0}
          defaultValue={0}
          className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500">Moneda</label>
        <input
          name="moneda"
          defaultValue="PEN"
          maxLength={3}
          className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </div>

      {state.error && <p className="col-span-full text-sm text-red-600">{state.error}</p>}

      <div className="col-span-full">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending ? "Creando..." : "Crear plan"}
        </button>
      </div>
    </form>
  );
}
