"use client";

import { useActionState, useState } from "react";
import { Plus, Send, Trash2 } from "lucide-react";
import { DESCRIPCION_MOTIVO_TRASLADO } from "@/server/sunat/catalogs/catalogo20";
import { BotonEnviar, Formulario, MensajeForm } from "@/components/formulario";
import { Campo, Panel } from "@/components/ui";
import { UnidadesMedida } from "@/components/UnidadesMedida";
import { crearGuiaRemisionAction } from "./actions";

const ITEM_VACIO = { descripcion: "", unidadMedida: "NIU", cantidad: "1", codigoProducto: "" };

export interface ComprobanteSustento {
  id: string;
  clienteTipoDoc: string;
  clienteNumDoc: string;
  clienteRazonSocial: string;
  etiqueta: string;
}

export function NuevaGuiaRemisionForm({
  hoy,
  partida,
  comprobantes,
}: {
  hoy: string;
  partida: { ubigeo: string; direccion: string };
  comprobantes: ComprobanteSustento[];
}) {
  const [estado, ejecutar] = useActionState(crearGuiaRemisionAction, {});
  const [items, setItems] = useState([ITEM_VACIO]);
  const [modalidad, setModalidad] = useState<"01" | "02">("01");
  const [destinatario, setDestinatario] = useState({ tipoDoc: "6", numDoc: "", razonSocial: "" });

  function editarItem(indice: number, cambio: Partial<typeof ITEM_VACIO>) {
    setItems((prev) => prev.map((item, i) => (i === indice ? { ...item, ...cambio } : item)));
  }

  // Lo habitual es enviar la mercadería al cliente del comprobante.
  function elegirSustento(id: string) {
    const c = comprobantes.find((x) => x.id === id);
    if (c && !destinatario.numDoc && (c.clienteTipoDoc === "6" || c.clienteTipoDoc === "1")) {
      setDestinatario({ tipoDoc: c.clienteTipoDoc, numDoc: c.clienteNumDoc, razonSocial: c.clienteRazonSocial });
    }
  }

  return (
    <Formulario
      accion={ejecutar}
      confirmar={{
        titulo: "¿Emitir la guía de remisión?",
        mensaje: `Se enviará a SUNAT a nombre de ${destinatario.razonSocial || "tu destinatario"}. No se puede deshacer.`,
        boton: "Emitir guía",
      }}
      className="max-w-4xl space-y-6"
    >
      <input type="hidden" name="itemsJson" value={JSON.stringify(items)} />

      <Panel titulo="Destinatario">
        <div className="space-y-4">
          <Campo
            etiqueta="Comprobante que sustenta el traslado (opcional)"
            ayuda="Al elegirlo se completan los datos del cliente."
          >
            <select
              name="documentoRelacionadoId"
              defaultValue=""
              onChange={(e) => elegirSustento(e.target.value)}
              className="control"
            >
              <option value="">Ninguno</option>
              {comprobantes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.etiqueta}
                </option>
              ))}
            </select>
          </Campo>
          <div className="grid gap-4 sm:grid-cols-[8rem_12rem_minmax(0,1fr)]">
            <Campo etiqueta="Documento">
              <select
                name="destinatarioTipoDoc"
                value={destinatario.tipoDoc}
                onChange={(e) => setDestinatario((d) => ({ ...d, tipoDoc: e.target.value }))}
                className="control"
              >
                <option value="6">RUC</option>
                <option value="1">DNI</option>
              </select>
            </Campo>
            <Campo etiqueta="Número">
              <input
                name="destinatarioNumDoc"
                value={destinatario.numDoc}
                onChange={(e) => setDestinatario((d) => ({ ...d, numDoc: e.target.value.trim() }))}
                required
                inputMode="numeric"
                pattern={destinatario.tipoDoc === "6" ? "\\d{11}" : "\\d{8}"}
                title={destinatario.tipoDoc === "6" ? "11 dígitos" : "8 dígitos"}
                autoComplete="off"
                className="control cifra"
              />
            </Campo>
            <Campo etiqueta="Razón social o nombre">
              <input
                name="destinatarioRazonSocial"
                value={destinatario.razonSocial}
                onChange={(e) => setDestinatario((d) => ({ ...d, razonSocial: e.target.value }))}
                required
                autoComplete="off"
                className="control"
              />
            </Campo>
          </div>
        </div>
      </Panel>

      <Panel titulo="Recorrido">
        <div className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
          <CampoUbigeo etiqueta="Ubigeo de partida" name="partidaUbigeo" inicial={partida.ubigeo} />
          <Campo etiqueta="Dirección de partida">
            <input name="partidaDireccion" defaultValue={partida.direccion} required className="control" />
          </Campo>
          <CampoUbigeo etiqueta="Ubigeo de llegada" name="llegadaUbigeo" />
          <Campo etiqueta="Dirección de llegada">
            <input name="llegadaDireccion" required className="control" />
          </Campo>
        </div>
      </Panel>

      <Panel titulo="Traslado">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Motivo">
            <select name="motivoTraslado" defaultValue="01" className="control">
              {Object.entries(DESCRIPCION_MOTIVO_TRASLADO)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([codigo, descripcion]) => (
                  <option key={codigo} value={codigo}>
                    {codigo} · {descripcion}
                  </option>
                ))}
            </select>
          </Campo>
          <Campo etiqueta="Detalle del motivo (opcional)">
            <input name="motivoTrasladoDescripcion" className="control" />
          </Campo>
          <Campo etiqueta="Inicio del traslado">
            <input name="fechaInicioTraslado" type="date" min={hoy} defaultValue={hoy} required className="control" />
          </Campo>
          <Campo etiqueta="Número de bultos (opcional)">
            <input name="numeroBultos" type="number" min="1" className="control" />
          </Campo>
          <Campo etiqueta="Peso bruto total">
            <input name="pesoBrutoTotal" type="number" step="0.001" min="0.001" required className="control" />
          </Campo>
          <Campo etiqueta="Unidad de peso">
            <select name="pesoBrutoUnidadMedida" defaultValue="KGM" className="control">
              <option value="KGM">Kilogramos</option>
              <option value="TNE">Toneladas</option>
            </select>
          </Campo>
        </div>
      </Panel>

      <Panel titulo="Transporte">
        <div className="mb-5 flex flex-wrap gap-x-6 gap-y-3">
          {(
            [
              ["01", "Público, con una empresa de transporte"],
              ["02", "Privado, con vehículo propio"],
            ] as const
          ).map(([valor, texto]) => (
            <label key={valor} className="flex cursor-pointer items-center gap-2 py-1">
              <input
                type="radio"
                name="modalidadTraslado"
                value={valor}
                checked={modalidad === valor}
                onChange={() => setModalidad(valor)}
                className="size-4"
              />
              {texto}
            </label>
          ))}
        </div>

        {modalidad === "01" ? (
          <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <input type="hidden" name="transportistaTipoDoc" value="6" />
            <Campo etiqueta="RUC del transportista">
              <input
                name="transportistaNumDoc"
                required
                inputMode="numeric"
                pattern="\d{11}"
                title="11 dígitos"
                className="control cifra"
              />
            </Campo>
            <Campo etiqueta="Razón social del transportista">
              <input name="transportistaRazonSocial" required className="control" />
            </Campo>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Placa del vehículo">
              <input name="vehiculoPlaca" required placeholder="Ej. ABC123" className="control uppercase" />
            </Campo>
            <Campo etiqueta="Nombres y apellidos del conductor">
              <input name="conductorNombres" required className="control" />
            </Campo>
            <Campo etiqueta="Documento del conductor">
              <select name="conductorTipoDoc" defaultValue="1" className="control">
                <option value="1">DNI</option>
                <option value="4">Carnet de extranjería</option>
              </select>
            </Campo>
            <Campo etiqueta="Número de documento">
              <input name="conductorNumDoc" required className="control cifra" />
            </Campo>
          </div>
        )}
      </Panel>

      <Panel titulo="Bienes a trasladar" sinRelleno>
        <UnidadesMedida />
        <ol className="divide-y divide-linea">
          {items.map((item, i) => (
            <li
              key={i}
              className="grid grid-cols-2 items-end gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_6rem_6rem_8rem_auto]"
            >
              <Campo etiqueta="Descripción" className="col-span-2 sm:col-span-1">
                <input
                  value={item.descripcion}
                  onChange={(e) => editarItem(i, { descripcion: e.target.value })}
                  required
                  className="control"
                />
              </Campo>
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
              <Campo etiqueta="Código (opc.)">
                <input
                  value={item.codigoProducto}
                  onChange={(e) => editarItem(i, { codigoProducto: e.target.value })}
                  className="control"
                />
              </Campo>
              {items.length > 1 && (
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}
                  className="btn btn-sutil justify-self-end px-2.5!"
                  aria-label={`Quitar bien ${i + 1}`}
                >
                  <Trash2 aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ol>
        <div className="border-t border-linea px-5 py-3">
          <button
            type="button"
            onClick={() => setItems((prev) => [...prev, ITEM_VACIO])}
            className="btn btn-sutil -ml-3"
          >
            <Plus aria-hidden />
            Agregar bien
          </button>
        </div>
      </Panel>

      <MensajeForm error={estado.error} />
      <BotonEnviar enviando="Emitiendo…" className="btn-emitir">
        <Send aria-hidden />
        Emitir guía a SUNAT
      </BotonEnviar>
    </Formulario>
  );
}

function CampoUbigeo({ etiqueta, name, inicial }: { etiqueta: string; name: string; inicial?: string }) {
  return (
    <Campo etiqueta={etiqueta}>
      <input
        name={name}
        defaultValue={inicial}
        required
        pattern="\d{6}"
        maxLength={6}
        inputMode="numeric"
        title="6 dígitos, por ejemplo 150101"
        placeholder="150101"
        className="control cifra"
      />
    </Campo>
  );
}
