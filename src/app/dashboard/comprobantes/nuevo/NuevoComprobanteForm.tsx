"use client";

import { useActionState, useMemo, useState } from "react";
import { Plus, Send, Trash2 } from "lucide-react";
import { RegimenTributario } from "@/generated/prisma/enums";
import { NOMBRE_TIPO } from "@/lib/etiquetas";
import { monto } from "@/lib/formato";
import { OPCIONES_TIPO_DOCUMENTO_CLIENTE, TOPE_BOLETA_SIN_DOCUMENTO } from "@/server/sunat/catalogs/catalogo06";
import { DESCRIPCION_MOTIVO_NOTA_CREDITO } from "@/server/sunat/catalogs/catalogo09";
import { DESCRIPCION_MOTIVO_NOTA_DEBITO } from "@/server/sunat/catalogs/catalogo10";
import {
  esOperacionExportacion,
  esOperacionExonerada,
  esOperacionGratuita,
  esOperacionGravada,
  OPCIONES_AFECTACION_IGV,
} from "@/server/sunat/catalogs/tipoAfectacionIgv";
import { REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";
import { BotonEnviar, Formulario, MensajeForm } from "@/components/formulario";
import { Totales } from "@/components/Totales";
import { Aviso, Campo, Panel } from "@/components/ui";
import { UnidadesMedida } from "@/components/UnidadesMedida";
import { crearComprobanteAction } from "./actions";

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

export type TipoComprobanteForm = "FACTURA" | "BOLETA" | "NOTA_CREDITO" | "NOTA_DEBITO";

export interface ComprobanteReferenciable {
  id: string;
  serie: string;
  moneda: string;
  clienteTipoDoc: string;
  clienteNumDoc: string;
  clienteRazonSocial: string;
  etiqueta: string;
}

const TIPOS: TipoComprobanteForm[] = ["FACTURA", "BOLETA", "NOTA_CREDITO", "NOTA_DEBITO"];
const CLIENTES_VARIOS = "CLIENTES VARIOS";

const redondear = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const valorVenta = (item: ItemForm) =>
  redondear((Number(item.cantidad) || 0) * (Number(item.valorUnitario) || 0));

export function NuevoComprobanteForm({
  regimenTributario,
  enPruebas,
  manana,
  seriesActivas,
  comprobantesReferenciables,
  tipoInicial,
  documentoReferenciaInicialId,
}: {
  regimenTributario: RegimenTributario;
  enPruebas: boolean;
  manana: string;
  seriesActivas: { tipoComprobante: TipoComprobanteForm; serie: string }[];
  comprobantesReferenciables: ComprobanteReferenciable[];
  tipoInicial?: TipoComprobanteForm;
  documentoReferenciaInicialId?: string;
}) {
  const esNrus = regimenTributario === RegimenTributario.NRUS;
  const itemVacio: ItemForm = {
    descripcion: "",
    unidadMedida: "NIU",
    cantidad: "1",
    valorUnitario: "",
    tipoAfectacionIgv: REGIMENES_TRIBUTARIOS[regimenTributario].afectacionIgvDefecto,
  };
  const tipoDefault: TipoComprobanteForm =
    tipoInicial && !(esNrus && tipoInicial === "FACTURA") ? tipoInicial : esNrus ? "BOLETA" : "FACTURA";
  const refInicial = comprobantesReferenciables.find((c) => c.id === documentoReferenciaInicialId);

  const [estado, ejecutar] = useActionState(crearComprobanteAction, {});
  const [tipo, setTipo] = useState(tipoDefault);
  const [serieElegida, setSerieElegida] = useState("");
  const [moneda, setMoneda] = useState(refInicial?.moneda ?? "PEN");
  const [referenciaId, setReferenciaId] = useState(refInicial?.id ?? "");
  const [condicionPago, setCondicionPago] = useState<"Contado" | "Credito">("Contado");
  const [cuotas, setCuotas] = useState<CuotaForm[]>([{ monto: "", fechaVencimiento: "" }]);
  const [cliente, setCliente] = useState({
    tipoDoc: refInicial?.clienteTipoDoc ?? (tipoDefault === "FACTURA" ? "6" : "1"),
    numDoc: refInicial?.clienteNumDoc ?? "",
    razonSocial: refInicial?.clienteRazonSocial ?? "",
  });
  const [items, setItems] = useState<ItemForm[]>([itemVacio]);

  const esNota = tipo === "NOTA_CREDITO" || tipo === "NOTA_DEBITO";
  const motivos = tipo === "NOTA_CREDITO" ? DESCRIPCION_MOTIVO_NOTA_CREDITO : DESCRIPCION_MOTIVO_NOTA_DEBITO;
  const referencia = comprobantesReferenciables.find((c) => c.id === referenciaId);
  const referenciables = esNrus
    ? comprobantesReferenciables.filter((c) => c.serie.startsWith("B"))
    : comprobantesReferenciables;
  const opcionesAfectacion = esNrus
    ? OPCIONES_AFECTACION_IGV.filter((o) => o.permitidaEnNrus)
    : OPCIONES_AFECTACION_IGV;

  // Una nota usa una serie con la misma letra (F o B) que el comprobante que afecta.
  const prefijoNota = esNota ? (referencia?.serie.charAt(0) ?? (esNrus ? "B" : "")) : "";
  const series = seriesActivas
    .filter((s) => s.tipoComprobante === tipo && s.serie.startsWith(prefijoNota))
    .map((s) => s.serie);
  const serie = series.includes(serieElegida) ? serieElegida : (series[0] ?? "");

  const resumen = useMemo(() => {
    const r = { opGravadas: 0, opExoneradas: 0, opInafectas: 0, opExportacion: 0, opGratuitas: 0, igv: 0, total: 0 };
    for (const item of items) {
      const valor = valorVenta(item);
      const codigo = item.tipoAfectacionIgv;
      if (esOperacionGratuita(codigo)) {
        r.opGratuitas += valor;
        continue;
      }
      if (esOperacionGravada(codigo)) {
        r.opGravadas += valor;
        r.igv += redondear(valor * 0.18);
      } else if (esOperacionExonerada(codigo)) r.opExoneradas += valor;
      else if (esOperacionExportacion(codigo)) r.opExportacion += valor;
      else r.opInafectas += valor;
    }
    r.total = redondear(r.opGravadas + r.opExoneradas + r.opInafectas + r.opExportacion + r.igv);
    return r;
  }, [items]);

  const sumaCuotas = redondear(cuotas.reduce((acc, c) => acc + (Number(c.monto) || 0), 0));
  const pideDocumento =
    tipo === "BOLETA" && cliente.tipoDoc === "-" && moneda === "PEN" && resumen.total >= TOPE_BOLETA_SIN_DOCUMENTO;

  function cambiarTipoDoc(tipoDoc: string) {
    setCliente((c) => {
      if (tipoDoc === "-") return { tipoDoc, numDoc: "-", razonSocial: c.razonSocial || CLIENTES_VARIOS };
      return {
        tipoDoc,
        numDoc: c.numDoc === "-" ? "" : c.numDoc,
        razonSocial: c.razonSocial === CLIENTES_VARIOS ? "" : c.razonSocial,
      };
    });
  }

  function cambiarTipo(nuevo: TipoComprobanteForm) {
    setTipo(nuevo);
    if (nuevo === "FACTURA") cambiarTipoDoc("6");
    else if (nuevo === "BOLETA" && cliente.tipoDoc === "6" && !cliente.numDoc) cambiarTipoDoc("1");
    if (nuevo === "NOTA_CREDITO" || nuevo === "NOTA_DEBITO") setCondicionPago("Contado");
  }

  function cambiarReferencia(id: string) {
    setReferenciaId(id);
    const elegido = comprobantesReferenciables.find((c) => c.id === id);
    if (!elegido) return;
    setMoneda(elegido.moneda);
    setCliente({
      tipoDoc: elegido.clienteTipoDoc,
      numDoc: elegido.clienteNumDoc,
      razonSocial: elegido.clienteRazonSocial,
    });
  }

  function editarItem(indice: number, cambio: Partial<ItemForm>) {
    setItems((prev) => prev.map((item, i) => (i === indice ? { ...item, ...cambio } : item)));
  }

  function editarCuota(indice: number, cambio: Partial<CuotaForm>) {
    setCuotas((prev) => prev.map((cuota, i) => (i === indice ? { ...cuota, ...cambio } : cuota)));
  }

  return (
    <Formulario
      accion={ejecutar}
      confirmar={() => ({
        titulo: `¿Emitir ${NOMBRE_TIPO[tipo].toLowerCase()} por ${monto(resumen.total, moneda)}?`,
        mensaje: (
          <>
            <p>
              A nombre de <strong className="text-tinta">{cliente.razonSocial}</strong>, serie {serie}.
            </p>
            <p className="mt-2">
              {enPruebas
                ? "Se enviará al ambiente de pruebas de SUNAT, sin validez tributaria."
                : "Se enviará a SUNAT y no se puede deshacer."}
            </p>
          </>
        ),
        boton: "Emitir",
      })}
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]"
    >
      <input type="hidden" name="itemsJson" value={JSON.stringify(items)} />
      <input type="hidden" name="cuotasJson" value={JSON.stringify(cuotas)} />

      <div className="min-w-0 space-y-6">
        <Panel>
          <fieldset>
            <legend className="etiqueta">Tipo de comprobante</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TIPOS.map((t) => (
                <label
                  key={t}
                  className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-linea-fuerte px-3 py-2 text-center font-semibold transition-colors hover:border-marca-300 has-checked:border-marca-600 has-checked:bg-marca-600 has-checked:text-white has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-marca-500"
                >
                  <input
                    type="radio"
                    name="tipoComprobante"
                    value={t}
                    checked={tipo === t}
                    disabled={esNrus && t === "FACTURA"}
                    onChange={() => cambiarTipo(t)}
                    className="sr-only"
                  />
                  {NOMBRE_TIPO[t]}
                </label>
              ))}
            </div>
            {esNrus && (
              <p className="ayuda">
                En el Nuevo RUS solo se emiten boletas y sus notas, sin IGV. SUNAT no permite facturas.
              </p>
            )}
          </fieldset>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Serie">
              <select
                name="serie"
                value={serie}
                onChange={(e) => setSerieElegida(e.target.value)}
                className="control"
              >
                {series.map((s) => (
                  <option key={s}>{s}</option>
                ))}
                {series.length === 0 && <option value="">Sin serie activa</option>}
              </select>
            </Campo>
            <Campo etiqueta="Moneda">
              <select name="moneda" value={moneda} onChange={(e) => setMoneda(e.target.value)} className="control">
                <option value="PEN">Soles (S/)</option>
                <option value="USD">Dólares (US$)</option>
              </select>
            </Campo>
            {esNota && (
              <>
                <Campo
                  etiqueta="Comprobante que afecta"
                  ayuda={referenciables.length === 0 && "Todavía no hay comprobantes aceptados para elegir."}
                >
                  <select
                    name="documentoReferenciaId"
                    required
                    value={referenciaId}
                    onChange={(e) => cambiarReferencia(e.target.value)}
                    className="control"
                  >
                    <option value="" disabled>
                      Elige un comprobante aceptado
                    </option>
                    {referenciables.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.etiqueta}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo etiqueta="Motivo">
                  <select
                    key={tipo}
                    name="motivoNota"
                    required
                    defaultValue={refInicial && tipo === "NOTA_CREDITO" ? "01" : ""}
                    className="control"
                  >
                    <option value="" disabled>
                      Elige un motivo
                    </option>
                    {/* Object.entries pondría "10" antes de "01": las claves numéricas van primero. */}
                    {Object.entries(motivos)
                      .sort(([a], [b]) => a.localeCompare(b))
                      .map(([codigo, descripcion]) => (
                        <option key={codigo} value={codigo}>
                          {codigo} · {descripcion}
                        </option>
                      ))}
                  </select>
                </Campo>
              </>
            )}
          </div>
        </Panel>

        <Panel titulo="Cliente">
          <div className="grid gap-4 sm:grid-cols-[13rem_11rem_minmax(0,1fr)]">
            <Campo etiqueta="Documento">
              <select
                name="clienteTipoDoc"
                value={cliente.tipoDoc}
                onChange={(e) => cambiarTipoDoc(e.target.value)}
                className="control"
              >
                {OPCIONES_TIPO_DOCUMENTO_CLIENTE.filter((o) => tipo !== "FACTURA" || o.codigo === "6").map((o) => (
                  <option key={o.codigo} value={o.codigo}>
                    {o.etiqueta}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Número">
              <input
                name="clienteNumDoc"
                value={cliente.numDoc}
                onChange={(e) => setCliente((c) => ({ ...c, numDoc: e.target.value }))}
                required
                readOnly={cliente.tipoDoc === "-"}
                inputMode={cliente.tipoDoc === "6" || cliente.tipoDoc === "1" ? "numeric" : undefined}
                autoComplete="off"
                className="control cifra"
              />
            </Campo>
            <Campo etiqueta="Razón social o nombre">
              <input
                name="clienteRazonSocial"
                value={cliente.razonSocial}
                onChange={(e) => setCliente((c) => ({ ...c, razonSocial: e.target.value }))}
                required
                autoComplete="off"
                className="control"
              />
            </Campo>
          </div>
          {pideDocumento && (
            <p role="alert" className="mt-3 font-medium text-error">
              Desde S/ {TOPE_BOLETA_SIN_DOCUMENTO}, SUNAT exige identificar al cliente en la boleta.
            </p>
          )}
        </Panel>

        <Panel
          titulo="Productos o servicios"
          descripcion={esNrus ? undefined : "Escribe el valor unitario sin IGV; el impuesto se calcula solo."}
          sinRelleno
        >
          <UnidadesMedida />
          <ol className="divide-y divide-linea">
            {items.map((item, i) => (
              <li key={i} className="space-y-4 p-5">
                <div className="flex items-end gap-2">
                  <Campo etiqueta={`Descripción${items.length > 1 ? ` del ítem ${i + 1}` : ""}`} className="flex-1">
                    <input
                      value={item.descripcion}
                      onChange={(e) => editarItem(i, { descripcion: e.target.value })}
                      required
                      maxLength={500}
                      className="control"
                    />
                  </Campo>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}
                      className="btn btn-sutil px-2.5!"
                      aria-label={`Quitar ítem ${i + 1}`}
                    >
                      <Trash2 aria-hidden />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-[6rem_7rem_8rem_minmax(0,1fr)]">
                  <Campo etiqueta="Cantidad">
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      required
                      value={item.cantidad}
                      onChange={(e) => editarItem(i, { cantidad: e.target.value })}
                      className="control"
                    />
                  </Campo>
                  <Campo etiqueta="Unidad">
                    <input
                      list="unidades-medida"
                      required
                      maxLength={3}
                      value={item.unidadMedida}
                      onChange={(e) => editarItem(i, { unidadMedida: e.target.value.toUpperCase() })}
                      className="control"
                    />
                  </Campo>
                  <Campo etiqueta="Valor unitario">
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      required
                      placeholder="0.00"
                      value={item.valorUnitario}
                      onChange={(e) => editarItem(i, { valorUnitario: e.target.value })}
                      className="control"
                    />
                  </Campo>
                  <Campo etiqueta="Afectación al IGV" className="col-span-2 sm:col-span-1">
                    <select
                      value={item.tipoAfectacionIgv}
                      onChange={(e) => editarItem(i, { tipoAfectacionIgv: e.target.value })}
                      className="control"
                    >
                      {opcionesAfectacion.map((o) => (
                        <option key={o.codigo} value={o.codigo}>
                          {o.descripcion}
                        </option>
                      ))}
                    </select>
                  </Campo>
                </div>
                {items.length > 1 && (
                  <p className="cifra text-right text-tinta-suave">
                    Importe <span className="font-semibold text-tinta">{monto(valorVenta(item), moneda)}</span>
                  </p>
                )}
              </li>
            ))}
          </ol>
          <div className="border-t border-linea px-5 py-3">
            <button
              type="button"
              onClick={() => setItems((prev) => [...prev, itemVacio])}
              className="btn btn-sutil -ml-3"
            >
              <Plus aria-hidden />
              Agregar ítem
            </button>
          </div>
        </Panel>

        {!esNota && (
          <Panel titulo="Forma de pago">
            <div className="flex flex-wrap gap-x-6 gap-y-3">
              {(
                [
                  ["Contado", "Al contado"],
                  ["Credito", "Al crédito, en cuotas"],
                ] as const
              ).map(([valor, texto]) => (
                <label key={valor} className="flex cursor-pointer items-center gap-2 py-1">
                  <input
                    type="radio"
                    name="condicionPago"
                    value={valor}
                    checked={condicionPago === valor}
                    onChange={() => setCondicionPago(valor)}
                    className="size-4"
                  />
                  {texto}
                </label>
              ))}
            </div>
            {condicionPago === "Credito" && (
              <div className="mt-4 space-y-3">
                {cuotas.map((cuota, i) => (
                  <div key={i} className="flex items-end gap-2">
                    <Campo etiqueta={`Cuota ${i + 1}`} className="flex-1">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        placeholder="Monto"
                        value={cuota.monto}
                        onChange={(e) => editarCuota(i, { monto: e.target.value })}
                        className="control"
                      />
                    </Campo>
                    <Campo etiqueta="Vence" className="flex-1">
                      <input
                        type="date"
                        min={manana}
                        required
                        value={cuota.fechaVencimiento}
                        onChange={(e) => editarCuota(i, { fechaVencimiento: e.target.value })}
                        className="control"
                      />
                    </Campo>
                    {cuotas.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setCuotas((prev) => prev.filter((_, j) => j !== i))}
                        className="btn btn-sutil px-2.5!"
                        aria-label={`Quitar cuota ${i + 1}`}
                      >
                        <Trash2 aria-hidden />
                      </button>
                    )}
                  </div>
                ))}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setCuotas((prev) => [...prev, { monto: "", fechaVencimiento: "" }])}
                    className="btn btn-sutil -ml-3"
                  >
                    <Plus aria-hidden />
                    Agregar cuota
                  </button>
                  <p className={`cifra ${sumaCuotas > resumen.total ? "font-semibold text-error" : "text-tinta-suave"}`}>
                    Cuotas {monto(sumaCuotas, moneda)} de {monto(resumen.total, moneda)}
                  </p>
                </div>
              </div>
            )}
          </Panel>
        )}
      </div>

      <div className="min-w-0 space-y-4 lg:sticky lg:top-6">
        <Panel titulo="Resumen">
          <Totales moneda={moneda} {...resumen} />
          <div className="mt-5 space-y-3">
            <MensajeForm error={estado.error} />
            <BotonEnviar enviando="Emitiendo…" className="btn-emitir w-full" disabled={!serie || pideDocumento}>
              <Send aria-hidden />
              Emitir a SUNAT
            </BotonEnviar>
          </div>
        </Panel>
        {!serie && (
          <Aviso tono="aviso" titulo="No hay una serie activa para este tipo">
            Créala o actívala en Emisor, sección Series.
          </Aviso>
        )}
      </div>
    </Formulario>
  );
}
