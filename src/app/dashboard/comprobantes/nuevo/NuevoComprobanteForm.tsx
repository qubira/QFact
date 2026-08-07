"use client";

import { useActionState, useState } from "react";
import { crearComprobanteAction, type CrearComprobanteState } from "./actions";

interface ItemForm {
  descripcion: string;
  unidadMedida: string;
  cantidad: string;
  valorUnitario: string;
  tipoAfectacionIgv: string;
}

const ITEM_VACIO: ItemForm = {
  descripcion: "",
  unidadMedida: "ZZ",
  cantidad: "1",
  valorUnitario: "0",
  tipoAfectacionIgv: "10",
};

const initialState: CrearComprobanteState = {};

export function NuevoComprobanteForm() {
  const [items, setItems] = useState<ItemForm[]>([{ ...ITEM_VACIO }]);
  const [state, formAction, pending] = useActionState(crearComprobanteAction, initialState);

  function actualizarItem(index: number, campo: keyof ItemForm, valor: string) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, [campo]: valor } : item)));
  }

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="itemsJson" value={JSON.stringify(items)} />

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700">Tipo de comprobante</label>
          <select
            name="tipoComprobante"
            defaultValue="FACTURA"
            className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
          >
            <option value="FACTURA">Factura</option>
            <option value="BOLETA">Boleta</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Moneda</label>
          <select
            name="moneda"
            defaultValue="PEN"
            className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
          >
            <option value="PEN">PEN</option>
            <option value="USD">USD</option>
          </select>
        </div>
      </div>

      <fieldset className="rounded-md border border-gray-200 p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Cliente</legend>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-gray-500">Tipo doc.</label>
            <select
              name="clienteTipoDoc"
              defaultValue="6"
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
            >
              <option value="6">RUC</option>
              <option value="1">DNI</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500">Número</label>
            <input
              name="clienteNumDoc"
              required
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500">Razón social / Nombre</label>
            <input
              name="clienteRazonSocial"
              required
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
            />
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-md border border-gray-200 p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Ítems</legend>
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
                type="number"
                step="0.01"
                min="0"
                placeholder="V. Unit."
                value={item.valorUnitario}
                onChange={(e) => actualizarItem(index, "valorUnitario", e.target.value)}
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
        <button
          type="button"
          onClick={() => setItems((prev) => [...prev, { ...ITEM_VACIO }])}
          className="mt-3 text-sm text-gray-700 underline"
        >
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
