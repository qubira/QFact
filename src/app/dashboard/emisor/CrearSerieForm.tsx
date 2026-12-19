"use client";

import { useActionState } from "react";
import { RegimenTributario } from "@/generated/prisma/enums";
import { crearSerieAction, type CrearSerieState } from "./actions";

const initialState: CrearSerieState = {};

export function CrearSerieForm({ regimenTributario }: { regimenTributario: RegimenTributario }) {
  const [state, formAction, pending] = useActionState(crearSerieAction, initialState);
  const esNrus = regimenTributario === RegimenTributario.NRUS;

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <div>
        <label className="block text-xs text-gray-500">Tipo de comprobante</label>
        <select
          name="tipoComprobante"
          defaultValue={esNrus ? "BOLETA" : "FACTURA"}
          className="mt-1 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
        >
          {!esNrus && <option value="FACTURA">Factura (F...)</option>}
          <option value="BOLETA">Boleta (B...)</option>
          <option value="NOTA_CREDITO">Nota de Crédito ({esNrus ? "B..." : "F... / B..."})</option>
          <option value="NOTA_DEBITO">Nota de Débito ({esNrus ? "B..." : "F... / B..."})</option>
          <option value="GUIA_REMISION_REMITENTE">Guía de Remisión (T...)</option>
        </select>
      </div>
      <div>
        <label className="block text-xs text-gray-500">Serie ({esNrus ? "ej. B002, BC02" : "ej. F002, B002"})</label>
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
      {state.ok && <p className="w-full text-sm text-green-700">Serie creada.</p>}
    </form>
  );
}
