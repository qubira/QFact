"use client";

import { useActionState, useState } from "react";
import { RegimenTributario } from "@/generated/prisma/enums";
import { LISTA_REGIMENES } from "@/server/sunat/regimenes";
import { actualizarDatosEmisorAction, type ActualizarEmisorState } from "./actions";

const initialState: ActualizarEmisorState = {};

export function EditarEmisorForm({
  ruc,
  esRuc10,
  razonSocial,
  nombreComercial,
  ubigeo,
  direccion,
  regimenTributario,
  categoriaNrus,
  coeficienteRenta,
}: {
  ruc: string;
  esRuc10: boolean;
  razonSocial: string;
  nombreComercial: string | null;
  ubigeo: string;
  direccion: string;
  regimenTributario: RegimenTributario;
  categoriaNrus: number | null;
  coeficienteRenta: string | null;
}) {
  const [regimen, setRegimen] = useState<RegimenTributario>(regimenTributario);
  const [state, formAction, pending] = useActionState(actualizarDatosEmisorAction, initialState);

  const infoActual = LISTA_REGIMENES.find((r) => r.codigo === regimen);

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs text-gray-500">Razón social / Nombres y apellidos (RUC {ruc})</label>
          <input
            name="razonSocial"
            defaultValue={razonSocial}
            required
            className="mt-1 w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500">Nombre comercial (opcional)</label>
          <input
            name="nombreComercial"
            defaultValue={nombreComercial ?? ""}
            className="mt-1 w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500">Ubigeo (6 dígitos SUNAT/INEI)</label>
          <input
            name="ubigeo"
            defaultValue={ubigeo}
            required
            maxLength={6}
            className="mt-1 w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-900"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500">Domicilio fiscal</label>
          <input
            name="direccion"
            defaultValue={direccion}
            required
            className="mt-1 w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-900"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-gray-700">Régimen tributario SUNAT</label>
          <select
            name="regimenTributario"
            value={regimen}
            onChange={(e) => setRegimen(e.target.value as RegimenTributario)}
            className="mt-1 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-900"
          >
            {LISTA_REGIMENES.map((r) => (
              <option key={r.codigo} value={r.codigo} disabled={r.soloRuc10 && !esRuc10}>
                {r.nombre}
                {r.soloRuc10 && !esRuc10 ? " (solo RUC 10)" : ""}
              </option>
            ))}
          </select>
        </div>

        {regimen === RegimenTributario.NRUS && (
          <div>
            <label className="block text-xs font-medium text-gray-700">Categoría NRUS</label>
            <select
              name="categoriaNrus"
              defaultValue={String(categoriaNrus ?? 1)}
              className="mt-1 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-900"
            >
              <option value="1">Categoría 1 — Hasta S/ 5,000/mes (Cuota S/ 20)</option>
              <option value="2">Categoría 2 — Hasta S/ 8,000/mes (Cuota S/ 50)</option>
            </select>
          </div>
        )}

        {(regimen === RegimenTributario.RMT || regimen === RegimenTributario.RG) && (
          <div>
            <label className="block text-xs font-medium text-gray-700">
              Coeficiente pago a cuenta IR (opcional, ej. 0.0150)
            </label>
            <input
              name="coeficienteRenta"
              type="number"
              step="0.0001"
              min="0"
              max="1"
              defaultValue={coeficienteRenta ?? ""}
              placeholder="Vacío = tasa legal (1% o 1.5%)"
              className="mt-1 w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm text-gray-900"
            />
          </div>
        )}
      </div>

      {infoActual && (
        <div className="rounded-md bg-gray-50 p-3 text-xs text-gray-700">
          <p className="font-medium text-gray-900">{infoActual.nombre}</p>
          <p className="mt-0.5">{infoActual.resumenTributos}</p>
          <p className="mt-0.5 text-gray-500">{infoActual.notaDeclaracionAnual}</p>
        </div>
      )}

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="text-sm text-green-700">Datos fiscales y régimen tributario actualizados.</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
      >
        {pending ? "Guardando..." : "Guardar datos fiscales y régimen"}
      </button>
    </form>
  );
}
