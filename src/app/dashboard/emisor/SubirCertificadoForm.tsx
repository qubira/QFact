"use client";

import { useActionState } from "react";
import { subirCertificadoAction, type SubirCertificadoState } from "./actions";

const initialState: SubirCertificadoState = {};

export function SubirCertificadoForm() {
  const [state, formAction, pending] = useActionState(subirCertificadoAction, initialState);

  return (
    <form action={formAction} className="space-y-3">
      <p className="text-sm font-medium text-gray-700">Cargar nuevo certificado (.pfx)</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-gray-500">Archivo .pfx</label>
          <input type="file" name="pfx" accept=".pfx,.p12" required className="mt-1 w-full text-sm text-gray-900" />
        </div>
        <div>
          <label className="block text-xs text-gray-500">Contraseña del certificado</label>
          <input
            type="password"
            name="password"
            required
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500">Entidad certificadora</label>
          <input
            type="text"
            name="entidadCertificadora"
            required
            placeholder="Ej. RENIEC, Certicámara"
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
        </div>
        <div />
        <div>
          <label className="block text-xs text-gray-500">Fecha de emisión</label>
          <input
            type="date"
            name="fechaEmision"
            required
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500">Fecha de vencimiento</label>
          <input
            type="date"
            name="fechaVencimiento"
            required
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
        </div>
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="text-sm text-green-700">Certificado cargado correctamente.</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Cargando..." : "Cargar certificado"}
      </button>
    </form>
  );
}
