"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { RegimenTributario } from "@/generated/prisma/enums";
import { LISTA_REGIMENES } from "@/server/sunat/regimenes";
import { altaClienteAction, type AltaClienteState } from "./actions";

const initialState: AltaClienteState = {};

export function AltaClienteForm() {
  const [ruc, setRuc] = useState("");
  const [regimen, setRegimen] = useState<RegimenTributario>(RegimenTributario.RMT);
  const [state, formAction, pending] = useActionState(altaClienteAction, initialState);

  const esRuc10 = ruc.startsWith("10");

  if (state.resultado) {
    return (
      <div className="max-w-lg space-y-4">
        <div className="rounded-md border border-green-300 bg-green-50 p-4 text-sm text-green-900">
          <p className="font-medium">Cliente creado.</p>
          <p>Tenant, emisor, series acordes al régimen y homologación (PENDIENTE) quedaron listos.</p>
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
        <legend className="px-1 text-sm font-medium text-gray-700">Emisor (RUC 10 / RUC 20)</legend>
        <div>
          <label className="block text-xs text-gray-500">RUC (11 dígitos)</label>
          <input
            name="ruc"
            value={ruc}
            onChange={(e) => setRuc(e.target.value)}
            required
            maxLength={11}
            pattern="\d{11}"
            placeholder="Ej. 10XXXXXXXXX"
            className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
          />
          {ruc.length >= 2 && (
            <p className="mt-1 text-xs text-gray-500">
              {esRuc10
                ? "Detectado: RUC 10 (Persona Natural con Negocio — aplica a NRUS, RER, RMT y RG)."
                : ruc.startsWith("20")
                  ? "Detectado: RUC 20 (Persona Jurídica — aplica a RER, RMT y RG)."
                  : "Verifica el prefijo del RUC (10 o 20)."}
            </p>
          )}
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
