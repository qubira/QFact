"use client";

import { useActionState, useMemo, useState } from "react";
import { RegimenTributario } from "@/generated/prisma/enums";
import { OPCIONES_TIPO_DOCUMENTO_CLIENTE, TOPE_BOLETA_SIN_DOCUMENTO } from "@/server/sunat/catalogs/catalogo06";
import { DESCRIPCION_MOTIVO_NOTA_CREDITO } from "@/server/sunat/catalogs/catalogo09";
import { DESCRIPCION_MOTIVO_NOTA_DEBITO } from "@/server/sunat/catalogs/catalogo10";
import {
  esOperacionExportacion,
  esOperacionExonerada,
  esOperacionGratuita,
  esOperacionGravada,
  esOperacionInafecta,
  OPCIONES_AFECTACION_IGV,
} from "@/server/sunat/catalogs/tipoAfectacionIgv";
import { REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";
import { crearComprobanteAction, type CrearComprobanteState } from "./actions";

interface ItemForm {
  descripcion: string;
  unidadMedida: string;
  cantidad: string;
  valorUnitario: string;
  tipoAfectacionIgv: string;
}

interface CuotaForm {
  monto: string;
  fechaVencimiento: string;
}

const initialState: CrearComprobanteState = {};

type TipoComprobanteForm = "FACTURA" | "BOLETA" | "NOTA_CREDITO" | "NOTA_DEBITO";

const ETIQUETA_TIPO: Record<TipoComprobanteForm, string> = {
  FACTURA: "una Factura",
  BOLETA: "una Boleta",
  NOTA_CREDITO: "una Nota de Crédito",
  NOTA_DEBITO: "una Nota de Débito",
};

export interface ComprobanteReferenciable {
  id: string;
  serie: string;
  clienteTipoDoc: string;
  clienteNumDoc: string;
  clienteRazonSocial: string;
  etiqueta: string;
}

export interface SerieActivaOption {
  tipoComprobante: TipoComprobanteForm;
  serie: string;
}

export function NuevoComprobanteForm({
  regimenTributario,
  seriesActivas,
  comprobantesReferenciables,
  tipoInicial,
  documentoReferenciaInicialId,
}: {
  regimenTributario: RegimenTributario;
  seriesActivas: SerieActivaOption[];
  comprobantesReferenciables: ComprobanteReferenciable[];
  tipoInicial?: TipoComprobanteForm;
  documentoReferenciaInicialId?: string;
}) {
  const esNrus = regimenTributario === RegimenTributario.NRUS;
  const infoRegimen = REGIMENES_TRIBUTARIOS[regimenTributario];
  const afectacionDefecto = infoRegimen.afectacionIgvDefecto;

  const tipoDefault: TipoComprobanteForm =
    tipoInicial && (!esNrus || tipoInicial !== "FACTURA") ? tipoInicial : esNrus ? "BOLETA" : "FACTURA";

  const refInicial = documentoReferenciaInicialId
    ? comprobantesReferenciables.find((c) => c.id === documentoReferenciaInicialId)
    : undefined;

  const [tipoComprobante, setTipoComprobante] = useState<TipoComprobanteForm>(tipoDefault);
  const [moneda, setMoneda] = useState<string>("PEN");
  const [documentoReferenciaId, setDocumentoReferenciaId] = useState<string>(refInicial?.id ?? "");
  const [condicionPago, setCondicionPago] = useState<"Contado" | "Credito">("Contado");
  const [cuotas, setCuotas] = useState<CuotaForm[]>([{ monto: "", fechaVencimiento: "" }]);

  const [clienteTipoDoc, setClienteTipoDoc] = useState<string>(
    refInicial?.clienteTipoDoc ?? (tipoDefault === "FACTURA" ? "6" : "1"),
  );
  const [clienteNumDoc, setClienteNumDoc] = useState<string>(refInicial?.clienteNumDoc ?? "");
  const [clienteRazonSocial, setClienteRazonSocial] = useState<string>(refInicial?.clienteRazonSocial ?? "");

  const [items, setItems] = useState<ItemForm[]>([
    {
      descripcion: "",
      unidadMedida: "ZZ",
      cantidad: "1",
      valorUnitario: "0",
      tipoAfectacionIgv: afectacionDefecto,
    },
  ]);

  const [state, formAction, pending] = useActionState(crearComprobanteAction, initialState);

  const esNota = tipoComprobante === "NOTA_CREDITO" || tipoComprobante === "NOTA_DEBITO";
  const motivos = tipoComprobante === "NOTA_CREDITO" ? DESCRIPCION_MOTIVO_NOTA_CREDITO : DESCRIPCION_MOTIVO_NOTA_DEBITO;

  const opcionesAfectacion = useMemo(
    () => (esNrus ? OPCIONES_AFECTACION_IGV.filter((o) => o.permitidaEnNrus) : OPCIONES_AFECTACION_IGV),
    [esNrus],
  );

  // Filtrar series compatibles: para NC/ND exige el mismo prefijo (F o B) que el comprobante referenciado.
  const refSeleccionado = comprobantesReferenciables.find((c) => c.id === documentoReferenciaId);
  const seriesCompatibles = useMemo(() => {
    const porTipo = seriesActivas.filter((s) => s.tipoComprobante === tipoComprobante);
    if (esNota && refSeleccionado) {
      const prefijo = refSeleccionado.serie.charAt(0).toUpperCase();
      return porTipo.filter((s) => s.serie.startsWith(prefijo));
    }
    if (esNrus && esNota) {
      return porTipo.filter((s) => s.serie.startsWith("B"));
    }
    return porTipo;
  }, [seriesActivas, tipoComprobante, esNota, refSeleccionado, esNrus]);

  // Resumen en vivo de totales antes de emitir.
  const resumen = useMemo(() => {
    let opGravadas = 0;
    let opExoneradas = 0;
    let opInafectas = 0;
    let opExportacion = 0;
    let opGratuitas = 0;
    let igv = 0;

    for (const item of items) {
      const cant = Number(item.cantidad) || 0;
      const vu = Number(item.valorUnitario) || 0;
      const vv = cant * vu;
      const cod = item.tipoAfectacionIgv;

      if (esOperacionGratuita(cod)) {
        opGratuitas += vv;
      } else if (esOperacionGravada(cod)) {
        opGravadas += vv;
        igv += Math.round(vv * 0.18 * 100) / 100;
      } else if (esOperacionExonerada(cod)) {
        opExoneradas += vv;
      } else if (esOperacionExportacion(cod)) {
        opExportacion += vv;
      } else if (esOperacionInafecta(cod)) {
        opInafectas += vv;
      } else {
        opInafectas += vv;
      }
    }

    const subtotal = opGravadas + opExoneradas + opInafectas + opExportacion;
    const total = subtotal + igv;
    return { opGravadas, opExoneradas, opInafectas, opExportacion, opGratuitas, subtotal, igv, total };
  }, [items]);

  function cambiarTipoComprobante(nuevoTipo: TipoComprobanteForm) {
    setTipoComprobante(nuevoTipo);
    if (nuevoTipo === "FACTURA") {
      setClienteTipoDoc("6");
    } else if (nuevoTipo === "BOLETA" && clienteTipoDoc === "6" && !clienteNumDoc) {
      setClienteTipoDoc("1");
    }
    if (nuevoTipo === "NOTA_CREDITO" || nuevoTipo === "NOTA_DEBITO") {
      setCondicionPago("Contado");
    }
  }

  function cambiarReferencia(idRef: string) {
    setDocumentoReferenciaId(idRef);
    const encontrado = comprobantesReferenciables.find((c) => c.id === idRef);
    if (encontrado) {
      setClienteTipoDoc(encontrado.clienteTipoDoc);
      setClienteNumDoc(encontrado.clienteNumDoc);
      setClienteRazonSocial(encontrado.clienteRazonSocial);
    }
  }

  function cambiarTipoDocCliente(nuevoTipoDoc: string) {
    setClienteTipoDoc(nuevoTipoDoc);
    if (nuevoTipoDoc === "-") {
      setClienteNumDoc("-");
      setClienteRazonSocial("CLIENTES VARIOS");
    } else if (clienteNumDoc === "-") {
      setClienteNumDoc("");
      if (clienteRazonSocial === "CLIENTES VARIOS") {
        setClienteRazonSocial("");
      }
    }
  }

  function actualizarItem(index: number, campo: keyof ItemForm, valor: string) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, [campo]: valor } : item)));
  }

  function actualizarCuota(index: number, campo: keyof CuotaForm, valor: string) {
    setCuotas((prev) => prev.map((c, i) => (i === index ? { ...c, [campo]: valor } : c)));
  }

  function manejarSubmit(evento: React.FormEvent<HTMLFormElement>) {
    const confirmado = window.confirm(
      `¿Confirmas que deseas emitir ${ETIQUETA_TIPO[tipoComprobante]} por ${moneda} ${resumen.total.toFixed(2)} a SUNAT?\n\nEsta acción es irreversible.`,
    );
    if (!confirmado) {
      evento.preventDefault();
    }
  }

  const referenciablesFiltrados = esNrus
    ? comprobantesReferenciables.filter((c) => c.serie.startsWith("B"))
    : comprobantesReferenciables;

  return (
    <form action={formAction} onSubmit={manejarSubmit} className="space-y-6">
      <input type="hidden" name="itemsJson" value={JSON.stringify(items)} />
      <input type="hidden" name="cuotasJson" value={JSON.stringify(cuotas)} />

      {/* Aviso de régimen tributario activo */}
      <div className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
        <p className="font-semibold">Régimen tributario activo: {infoRegimen.nombre}</p>
        <p className="mt-0.5">
          {esNrus
            ? "En Nuevo RUS solo puedes emitir Boletas de Venta (y Notas sobre Boletas) sin IGV discriminado (Exonerado 20 / Inafecto 30). Las Facturas están deshabilitadas por normativa SUNAT."
            : `${infoRegimen.resumenTributos} Puedes emitir Facturas, Boletas, Notas de Crédito/Débito con operaciones Gravadas, Exoneradas, Inafectas, Exportación o Gratuitas.`}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-sm font-medium text-gray-700">Tipo de comprobante</label>
          <select
            name="tipoComprobante"
            value={tipoComprobante}
            onChange={(e) => cambiarTipoComprobante(e.target.value as TipoComprobanteForm)}
            className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
          >
            {!esNrus && <option value="FACTURA">Factura (01)</option>}
            <option value="BOLETA">Boleta de Venta (03)</option>
            <option value="NOTA_CREDITO">Nota de Crédito (07)</option>
            <option value="NOTA_DEBITO">Nota de Débito (08)</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Serie</label>
          <select
            name="serie"
            className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            defaultValue={seriesCompatibles[0]?.serie ?? ""}
          >
            {seriesCompatibles.map((s) => (
              <option key={s.serie} value={s.serie}>
                {s.serie}
              </option>
            ))}
            {seriesCompatibles.length === 0 && <option value="">Sin serie activa compatible</option>}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Moneda</label>
          <select
            name="moneda"
            value={moneda}
            onChange={(e) => setMoneda(e.target.value)}
            className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
          >
            <option value="PEN">PEN (Soles)</option>
            <option value="USD">USD (Dólares)</option>
          </select>
        </div>
      </div>

      {esNota && (
        <fieldset className="rounded-md border border-amber-300 bg-amber-50 p-4">
          <legend className="px-1 text-sm font-medium text-amber-900">
            Comprobante que afecta esta {tipoComprobante === "NOTA_CREDITO" ? "Nota de Crédito" : "Nota de Débito"}
          </legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-gray-600">Comprobante referenciado</label>
              <select
                name="documentoReferenciaId"
                required={esNota}
                value={documentoReferenciaId}
                onChange={(e) => cambiarReferencia(e.target.value)}
                className="mt-1 w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
              >
                <option value="" disabled>
                  Selecciona un comprobante ACEPTADO
                </option>
                {referenciablesFiltrados.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.etiqueta}
                  </option>
                ))}
              </select>
              {referenciablesFiltrados.length === 0 && (
                <p className="mt-1 text-xs text-amber-800">
                  Todavía no hay comprobantes aceptados compatibles para referenciar.
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs text-gray-600">Motivo (Catálogo SUNAT)</label>
              <select
                name="motivoNota"
                required={esNota}
                defaultValue={documentoReferenciaInicialId ? "01" : ""}
                className="mt-1 w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
              >
                <option value="" disabled>
                  Selecciona un motivo
                </option>
                {Object.entries(motivos).map(([codigo, descripcion]) => (
                  <option key={codigo} value={codigo}>
                    {codigo} — {descripcion}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>
      )}

      {/* Forma de pago (Contado / Crédito con cuotas) */}
      {!esNota && (
        <fieldset className="rounded-md border border-gray-200 bg-white p-4">
          <legend className="px-1 text-sm font-medium text-gray-700">Forma de pago</legend>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-gray-800">
              <input
                type="radio"
                name="condicionPago"
                value="Contado"
                checked={condicionPago === "Contado"}
                onChange={() => setCondicionPago("Contado")}
              />
              Contado
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-800">
              <input
                type="radio"
                name="condicionPago"
                value="Credito"
                checked={condicionPago === "Credito"}
                onChange={() => setCondicionPago("Credito")}
              />
              Crédito (con cuotas)
            </label>
          </div>

          {condicionPago === "Credito" && (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-gray-500">
                SUNAT exige indicar el monto y fecha de vencimiento de cada cuota cuando el comprobante es a crédito.
              </p>
              {cuotas.map((cuota, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-2 text-xs text-gray-600">Cuota {idx + 1}</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="Monto"
                    value={cuota.monto}
                    onChange={(e) => actualizarCuota(idx, "monto", e.target.value)}
                    required
                    className="col-span-4 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
                  />
                  <input
                    type="date"
                    value={cuota.fechaVencimiento}
                    onChange={(e) => actualizarCuota(idx, "fechaVencimiento", e.target.value)}
                    required
                    className="col-span-5 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
                  />
                  <button
                    type="button"
                    onClick={() => setCuotas((prev) => prev.filter((_, i) => i !== idx))}
                    disabled={cuotas.length === 1}
                    className="col-span-1 text-sm text-red-600 disabled:opacity-30"
                    aria-label="Quitar cuota"
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setCuotas((prev) => [...prev, { monto: "", fechaVencimiento: "" }])}
                className="text-xs text-gray-700 underline"
              >
                + Agregar cuota
              </button>
            </div>
          )}
        </fieldset>
      )}

      <fieldset className="rounded-md border border-gray-200 bg-white p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Cliente</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs text-gray-500">Tipo doc.</label>
            <select
              name="clienteTipoDoc"
              value={clienteTipoDoc}
              onChange={(e) => cambiarTipoDocCliente(e.target.value)}
              className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            >
              {OPCIONES_TIPO_DOCUMENTO_CLIENTE.filter((o) =>
                tipoComprobante === "FACTURA" ? o.codigo === "6" : true,
              ).map((op) => (
                <option key={op.codigo} value={op.codigo}>
                  {op.etiqueta}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500">Número</label>
            <input
              name="clienteNumDoc"
              value={clienteNumDoc}
              onChange={(e) => setClienteNumDoc(e.target.value)}
              required
              placeholder={clienteTipoDoc === "6" ? "11 dígitos" : clienteTipoDoc === "1" ? "8 dígitos" : "-"}
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500">Razón social / Nombre</label>
            <input
              name="clienteRazonSocial"
              value={clienteRazonSocial}
              onChange={(e) => setClienteRazonSocial(e.target.value)}
              required
              className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
            />
          </div>
        </div>
        {tipoComprobante === "BOLETA" && clienteTipoDoc === "-" && resumen.total >= TOPE_BOLETA_SIN_DOCUMENTO && (
          <p className="mt-2 text-xs text-red-600">
            Atención: esta Boleta supera S/ {TOPE_BOLETA_SIN_DOCUMENTO}.00; SUNAT exige DNI, CE, Pasaporte o RUC del
            cliente.
          </p>
        )}
      </fieldset>

      <fieldset className="rounded-md border border-gray-200 bg-white p-4">
        <legend className="px-1 text-sm font-medium text-gray-700">Ítems y afectación IGV</legend>
        <div className="space-y-3">
          {items.map((item, index) => (
            <div key={index} className="space-y-2 rounded-md border border-gray-100 bg-gray-50 p-3">
              <div className="grid grid-cols-12 gap-2">
                <input
                  className="col-span-5 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
                  placeholder="Descripción del producto o servicio"
                  value={item.descripcion}
                  onChange={(e) => actualizarItem(index, "descripcion", e.target.value)}
                  required
                />
                <input
                  className="col-span-2 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
                  placeholder="Unidad (NIU/ZZ)"
                  value={item.unidadMedida}
                  onChange={(e) => actualizarItem(index, "unidadMedida", e.target.value)}
                />
                <input
                  className="col-span-2 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="Cant."
                  value={item.cantidad}
                  onChange={(e) => actualizarItem(index, "cantidad", e.target.value)}
                />
                <input
                  className="col-span-2 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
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
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-500">Afectación IGV:</label>
                <select
                  value={item.tipoAfectacionIgv}
                  onChange={(e) => actualizarItem(index, "tipoAfectacionIgv", e.target.value)}
                  className="flex-1 rounded-md border border-gray-300 bg-white px-2 py-1 text-xs text-gray-900"
                >
                  {opcionesAfectacion.map((op) => (
                    <option key={op.codigo} value={op.codigo}>
                      {op.descripcion}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setItems((prev) => [
              ...prev,
              {
                descripcion: "",
                unidadMedida: "ZZ",
                cantidad: "1",
                valorUnitario: "0",
                tipoAfectacionIgv: afectacionDefecto,
              },
            ])
          }
          className="mt-3 text-sm text-gray-700 underline"
        >
          + Agregar ítem
        </button>

        {/* Vista previa de totales */}
        <div className="mt-4 border-t border-gray-200 pt-3 text-right text-sm">
          {resumen.opGravadas > 0 && (
            <p className="text-gray-600">
              Op. Gravada: {moneda} {resumen.opGravadas.toFixed(2)}
            </p>
          )}
          {resumen.opExoneradas > 0 && (
            <p className="text-gray-600">
              Op. Exonerada: {moneda} {resumen.opExoneradas.toFixed(2)}
            </p>
          )}
          {resumen.opInafectas > 0 && (
            <p className="text-gray-600">
              Op. Inafecta: {moneda} {resumen.opInafectas.toFixed(2)}
            </p>
          )}
          {resumen.opExportacion > 0 && (
            <p className="text-gray-600">
              Op. Exportación: {moneda} {resumen.opExportacion.toFixed(2)}
            </p>
          )}
          {resumen.opGratuitas > 0 && (
            <p className="text-gray-500">
              Op. Gratuita (referencial): {moneda} {resumen.opGratuitas.toFixed(2)}
            </p>
          )}
          {!esNrus && (
            <p className="text-gray-600">
              IGV (18%): {moneda} {resumen.igv.toFixed(2)}
            </p>
          )}
          <p className="text-base font-semibold text-gray-900">
            Importe Total: {moneda} {resumen.total.toFixed(2)}
          </p>
        </div>
      </fieldset>

      {state.error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}

      <button
        type="submit"
        disabled={pending || seriesCompatibles.length === 0}
        className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
      >
        {pending ? "Emitiendo a SUNAT..." : "Emitir a SUNAT"}
      </button>
    </form>
  );
}
