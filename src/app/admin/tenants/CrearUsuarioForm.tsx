"use client";

import { useActionState } from "react";
import { crearUsuarioTenantAction, type CrearUsuarioState } from "./actions";

const initialState: CrearUsuarioState = {};

export function CrearUsuarioForm({ tenantId }: { tenantId: string }) {
  const [state, formAction, pending] = useActionState(crearUsuarioTenantAction.bind(null, tenantId), initialState);

  return (
    <div className="space-y-2">
      <form action={formAction} className="flex flex-wrap items-end gap-2">
        <div>
          <label className="block text-xs text-gray-500">Email</label>
          <input
            name="email"
            type="email"
            required
            className="mt-1 rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-900"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500">Rol</label>
          <select name="rol" defaultValue="OPERADOR" className="mt-1 rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-900">
            <option value="TENANT_ADMIN">TENANT_ADMIN</option>
            <option value="OPERADOR">OPERADOR</option>
            <option value="LECTURA">LECTURA</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
        >
          {pending ? "Creando..." : "Crear usuario"}
        </button>
      </form>

      {state.error && <p className="text-xs text-red-600">{state.error}</p>}

      {state.passwordTemporal && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs">
          <p className="font-medium text-amber-900">
            Contraseña temporal para {state.email} — pásala ahora, no se vuelve a mostrar:
          </p>
          <code className="mt-1 block break-all rounded bg-white px-2 py-1 text-xs text-gray-900">
            {state.passwordTemporal}
          </code>
        </div>
      )}
    </div>
  );
}
