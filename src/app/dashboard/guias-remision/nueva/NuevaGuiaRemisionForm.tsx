"use client";

import { useActionState, useState } from "react";
import { DESCRIPCION_MOTIVO_TRASLADO } from "@/server/sunat/catalogs/catalogo20";
import { crearGuiaRemisionAction, type CrearGuiaRemisionState } from "./actions";

interface ItemForm {
  descripcion: string;
  unidadMedida: string;
  cantidad: string;
  codigoProducto: string;
}

const ITEM_VACIO: ItemForm = { descripcion: "", unidadMedida: "NIU", cantidad: "1", codigoProducto: "" };

const initialState: CrearGuiaRemisionState = {};

export interface ComprobanteReferenciable {
  id: string;
  etiqueta: string;
}

export function NuevaGuiaRemisionForm({
  comprobantesReferenciables,
}: {
  comprobantesReferenciables: ComprobanteReferenciable[];
}) {
  const [items, setItems] = useState<ItemForm[]>([{ ...ITEM_VACIO }]);
  const [modalidad, setModalidad] = useState<"01" | "02">("01");
  const [state, formAction, pending] = useActionState(crearGuiaRemisionAction, initialState);

  function actualizarItem(index: number, campo: keyof ItemForm, valor: string) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, [campo]: valor } : item)));
  }

  function manejarSubmit(evento: React.FormEvent<HTMLFormElement>) {
    const confirmado = window.confirm(
      "¿Confirmás que querés emitir esta Guía de Remisión a SUNAT?\n\nEsta acción no se puede deshacer.",
    );
    if (!confirmado) {
      evento.preventDefault();
    }
  }

  return (
    <form action={formAction} onSubmit={manejarSubmit} className="space-y-6">
      <input type="hidden" name="itemsJson" value={JSON.stringify(items)} />

      <fieldset className="rounded-md border border-gray-200 p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Destinatario</legend>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-gray-500">Tipo doc.</label>
            <select
              name="destinatarioTipoDoc"
              defaultValue="6"
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
            >
              <option value="6">RUC</option>
              <option value="1">DNI</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500">Número</label>
            <input name="destinatarioNumDoc" required className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900" />
          </div>
          <div>
            <label className="block text-xs text-gray-500">Razón social / Nombre</label>
            <input name="destinatarioRazonSocial" required className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900" />
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-md border border-gray-200 p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Traslado</legend>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-500">Motivo de traslado</label>
            <select name="motivoTraslado" defaultValue="01" className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900">
              {Object.entries(DESCRIPCION_MOTIVO_TRASLADO).map(([codigo, descripcion]) => (
                <option key={codigo} value={codigo}>
                  {codigo} — {descripcion}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500">Descripción adicional (opcional)</label>
            <input name="motivoTrasladoDescripcion" className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900" />
          </div>
          <div>
            <label className="block text-xs text-gray-500">Documento que sustenta (opcional)</label>
            <select name="documentoRelacionadoId" defaultValue="" className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900">
              <option value="">— Ninguno —</option>
              {comprobantesReferenciables.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.etiqueta}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500">Fecha inicio de traslado</label>
            <input name="fechaInicioTraslado" type="date" required className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900" />
          </div>
          <div>
            <label className="block text-xs text-gray-500">Peso bruto total</label>
            <input name="pesoBrutoTotal" type="number" step="0.001" min="0.001" required className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900" />
          </div>
          <div>
            <label className="block text-xs text-gray-500">Unidad de peso</label>
            <select name="pesoBrutoUnidadMedida" defaultValue="KGM" className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900">
              <option value="KGM">Kilogramos (KGM)</option>
              <option value="TNE">Toneladas (TNE)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500">Número de bultos (opcional)</label>
            <input name="numeroBultos" type="number" min="1" className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900" />
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-md border border-gray-200 p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Direcciones</legend>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-gray-500">Ubigeo de partida</label>
            <input name="partidaUbigeo" required placeholder="Ej. 150101" className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900" />
          </div>
          <div>
            <label className="block text-xs text-gray-500">Dirección de partida</label>
            <input name="partidaDireccion" required className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900" />
          </div>
          <div>
            <label className="block text-xs text-gray-500">Ubigeo de llegada</label>
            <input name="llegadaUbigeo" required placeholder="Ej. 150101" className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900" />
          </div>
          <div>
            <label className="block text-xs text-gray-500">Dirección de llegada</label>
            <input name="llegadaDireccion" required className="mt-1 w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900" />
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-md border border-gray-200 p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Modalidad de traslado</legend>
        <div className="mb-3">
          <select
            name="modalidadTraslado"
            value={modalidad}
            onChange={(e) => setModalidad(e.target.value as "01" | "02")}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
          >
            <option value="01">Transporte público</option>
            <option value="02">Transporte privado</option>
          </select>
        </div>

        {modalidad === "01" ? (
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-gray-500">Tipo doc. transportista</label>
              <select name="transportistaTipoDoc" defaultValue="6" className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900">
                <option value="6">RUC</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500">RUC transportista</label>
              <input name="transportistaNumDoc" required className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900" />
            </div>
            <div>
              <label className="block text-xs text-gray-500">Razón social transportista</label>
              <input name="transportistaRazonSocial" required className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900" />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-500">Placa del vehículo</label>
              <input name="vehiculoPlaca" required className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900" />
            </div>
            <div />
            <div>
              <label className="block text-xs text-gray-500">Tipo doc. conductor</label>
              <select name="conductorTipoDoc" defaultValue="1" className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900">
                <option value="1">DNI</option>
                <option value="4">Carnet de extranjería</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500">Número doc. conductor</label>
              <input name="conductorNumDoc" required className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs text-gray-500">Nombres y apellidos del conductor</label>
              <input name="conductorNombres" required className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900" />
            </div>
          </div>
        )}
      </fieldset>

      <fieldset className="rounded-md border border-gray-200 p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Bienes a transportar</legend>
        <div className="space-y-3">
          {items.map((item, index) => (
            <div key={index} className="grid grid-cols-12 gap-2">
              <input
                className="col-span-5 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
                placeholder="Descripción"
                value={item.descripcion}
                onChange={(e) => actualizarItem(index, "descripcion", e.target.value)}
                required
              />
              <input
                className="col-span-2 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
                placeholder="Unidad"
                value={item.unidadMedida}
                onChange={(e) => actualizarItem(index, "unidadMedida", e.target.value)}
              />
              <input
                className="col-span-2 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
                type="number"
                step="0.01"
                min="0"
                placeholder="Cant."
                value={item.cantidad}
                onChange={(e) => actualizarItem(index, "cantidad", e.target.value)}
              />
              <input
                className="col-span-2 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
                placeholder="Código (opcional)"
                value={item.codigoProducto}
                onChange={(e) => actualizarItem(index, "codigoProducto", e.target.value)}
              />
              <button
                type="button"
                onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                disabled={items.length === 1}
                className="col-span-1 text-sm text-red-600 disabled:opacity-30"
                aria-label="Quitar ítem"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setItems((prev) => [...prev, { ...ITEM_VACIO }])} className="mt-3 text-sm text-gray-700 underline">
          + Agregar ítem
        </button>
      </fieldset>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? "Emitiendo..." : "Emitir a SUNAT"}
      </button>
    </form>
  );
}
