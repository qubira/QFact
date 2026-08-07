"use client";

import { useActionState } from "react";
import Link from "next/link";
import { altaClienteAction, type AltaClienteState } from "./actions";

const initialState: AltaClienteState = {};

export function AltaClienteForm() {
  const [state, formAction, pending] = useActionState(altaClienteAction, initialState);

  if (state.resultado) {
    return (
      <div className="max-w-lg space-y-4">
        <div className="rounded-md border border-green-300 bg-green-50 p-4 text-sm text-green-900">
          <p className="font-medium">Cliente creado.</p>
          <p>Tenant, emisor, series y homologación (PENDIENTE) quedaron listos.</p>
        </div>
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
          <p className="font-medium text-amber-900">
            Contraseña temporal para {state.resultado.usuarioAdmin.email} — pásasela ahora, no se vuelve a mostrar:
          </p>
          <code className="mt-1 block break-all rounded bg-white px-2 py-1 text-xs text-gray-900">
            {state.resultado.usuarioAdmin.passwordTemporal}
          </code>
        </div>
        <p className="text-sm text-gray-600">
          Le falta cargar sus credenciales SOL y su certificado digital — eso lo hace el propio cliente desde{" "}
          <span className="font-medium">Emisor</span> en su panel.
        </p>
        <Link href="/admin/tenants" className="text-sm text-gray-700 underline hover:text-gray-900">
          Volver a Tenants
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="max-w-lg space-y-4">
      <fieldset className="space-y-3 rounded-lg border border-gray-200 p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Cliente (Tenant)</legend>
        <div>
          <label className="block text-xs text-gray-500">Nombre comercial</label>
          <input
            name="nombreComercial"
            required
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500">Email de contacto</label>
          <input
            name="emailContacto"
            type="email"
            required
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
        </div>
      </fieldset>

      <fieldset className="space-y-3 rounded-lg border border-gray-200 p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Emisor (RUC)</legend>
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
          <label className="block text-xs text-gray-500">Nombre comercial del emisor (opcional)</label>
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
      </fieldset>

      <fieldset className="space-y-3 rounded-lg border border-gray-200 p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Primer usuario</legend>
        <div>
          <label className="block text-xs text-gray-500">Email (será TENANT_ADMIN)</label>
          <input
            name="emailUsuarioAdmin"
            type="email"
            required
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
        </div>
      </fieldset>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Creando..." : "Crear cliente"}
      </button>
    </form>
  );
}
