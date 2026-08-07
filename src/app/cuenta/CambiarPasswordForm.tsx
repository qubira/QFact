"use client";

import { useActionState } from "react";
import { cambiarPasswordAction, type CambiarPasswordState } from "./actions";

const initialState: CambiarPasswordState = {};

export function CambiarPasswordForm() {
  const [state, formAction, pending] = useActionState(cambiarPasswordAction, initialState);

  return (
    <form action={formAction} className="max-w-sm space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700">Contraseña actual</label>
        <input
          name="passwordActual"
          type="password"
          required
          className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700">Nueva contraseña</label>
        <input
          name="passwordNueva"
          type="password"
          required
          minLength={8}
          className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700">Confirmar nueva contraseña</label>
        <input
          name="passwordConfirmar"
          type="password"
          required
          minLength={8}
          className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
        />
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Guardando..." : "Cambiar contraseña"}
      </button>
    </form>
  );
}
