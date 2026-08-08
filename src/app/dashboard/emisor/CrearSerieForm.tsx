"use client";

import { useActionState } from "react";
import { crearSerieAction, type CrearSerieState } from "./actions";

const initialState: CrearSerieState = {};

export function CrearSerieForm() {
  const [state, formAction, pending] = useActionState(crearSerieAction, initialState);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <div>
        <label className="block text-xs text-gray-500">Tipo de comprobante</label>
        <select
          name="tipoComprobante"
          defaultValue="FACTURA"
          className="mt-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        >
          <option value="FACTURA">Factura</option>
          <option value="BOLETA">Boleta</option>
          <option value="NOTA_CREDITO">Nota de Crédito</option>
          <option value="NOTA_DEBITO">Nota de Débito</option>
          <option value="GUIA_REMISION_REMITENTE">Guía de Remisión</option>
        </select>
      </div>
      <div>
        <label className="block text-xs text-gray-500">Serie (ej. F002)</label>
        <input
          name="serie"
          required
          maxLength={4}
          className="mt-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Creando..." : "Crear serie"}
      </button>

      {state.error && <p className="w-full text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
