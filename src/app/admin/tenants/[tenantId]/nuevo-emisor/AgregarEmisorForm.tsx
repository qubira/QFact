"use client";

import { useActionState, useState } from "react";
import { RegimenTributario } from "@/generated/prisma/enums";
import { LISTA_REGIMENES } from "@/server/sunat/regimenes";
import { agregarEmisorAction, type AgregarEmisorState } from "./actions";

const initialState: AgregarEmisorState = {};

export function AgregarEmisorForm({ tenantId }: { tenantId: string }) {
  const [regimen, setRegimen] = useState<RegimenTributario>(RegimenTributario.RMT);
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
          placeholder="Ej. 10XXXXXXXXX"
          className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500">Régimen tributario SUNAT</label>
        <select
          name="regimenTributario"
          value={regimen}
          onChange={(e) => setRegimen(e.target.value as RegimenTributario)}
          className="mt-1 w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
        >
          {LISTA_REGIMENES.map((r) => (
            <option key={r.codigo} value={r.codigo}>
              {r.nombre}
            </option>
          ))}
        </select>
      </div>
      {regimen === RegimenTributario.NRUS && (
        <div>
          <label className="block text-xs text-gray-500">Categoría NRUS</label>
          <select
            name="categoriaNrus"
            defaultValue="1"
            className="mt-1 w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
          >
            <option value="1">Categoría 1 — Hasta S/ 5,000/mes (Cuota S/ 20)</option>
            <option value="2">Categoría 2 — Hasta S/ 8,000/mes (Cuota S/ 50)</option>
          </select>
        </div>
      )}
      <div>
        <label className="block text-xs text-gray-500">Razón social / Apellidos y Nombres</label>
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
