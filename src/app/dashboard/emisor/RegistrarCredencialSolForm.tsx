"use client";

import { useActionState } from "react";
import { registrarCredencialSolAction, type RegistrarCredencialSolState } from "./actions";

const initialState: RegistrarCredencialSolState = {};

export function RegistrarCredencialSolForm() {
  const [state, formAction, pending] = useActionState(registrarCredencialSolAction, initialState);

  return (
    <form action={formAction} className="space-y-3">
      <p className="text-sm font-medium text-gray-700">Configurar credenciales SOL</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-gray-500">Usuario SOL</label>
          <input
            type="text"
            name="usuarioSol"
            required
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500">Clave SOL</label>
          <input
            type="password"
            name="claveSol"
            required
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
        </div>
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="text-sm text-green-700">Credenciales SOL guardadas.</p>}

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
