"use client";

import { seleccionarEmisorAction } from "./actions";

interface EmisorOpcion {
  id: string;
  ruc: string;
  razonSocial: string;
}

export function EmisorSelector({ emisores, actualId }: { emisores: EmisorOpcion[]; actualId: string }) {
  if (emisores.length <= 1) return null;

  return (
    <form action={seleccionarEmisorAction}>
      <select
        name="emisorId"
        defaultValue={actualId}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="rounded-md border border-gray-300 px-2 py-1 text-sm text-gray-900"
      >
        {emisores.map((emisor) => (
          <option key={emisor.id} value={emisor.id}>
            {emisor.razonSocial} — {emisor.ruc}
          </option>
        ))}
      </select>
    </form>
  );
}
