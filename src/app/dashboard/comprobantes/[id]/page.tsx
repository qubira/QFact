import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FileCheck2, FileCode2, FileText, Send } from "lucide-react";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { puedeEscribir } from "@/lib/auth/permisos";
import { prisma } from "@/server/db/client";
import { documentoIdentidad, NOMBRE_TIPO } from "@/lib/etiquetas";
import { fecha, fechaHora, fechaIsoCorta, monto } from "@/lib/formato";
import { desglosarItemsPorAfectacion } from "@/server/comprobantes/calculos";
import { esComprobanteAnulablePorBaja } from "@/server/comprobantes/bajas";
import { esOperacionGratuita } from "@/server/sunat/catalogs/tipoAfectacionIgv";
import { Bitacora, ultimoError } from "@/components/Bitacora";
import { FormAccion } from "@/components/formulario";
import { Totales } from "@/components/Totales";
import { Aviso, Campo, Dato, Encabezado, EstadoChip, Panel, Tabla } from "@/components/ui";
import { consultarEstadoBajaAction, darDeBajaComprobanteAction, reenviarComprobanteAction } from "./actions";

export const metadata: Metadata = { title: "Comprobante" };

export default async function ComprobanteDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const { id } = await params;
  const comprobante = await prisma.comprobante.findFirst({
    where: { id, emisor: { tenantId: sesion.tenantId } },
    include: {
      items: { orderBy: { numeroItem: "asc" } },
      eventos: { orderBy: { createdAt: "asc" } },
      comunicacionesBaja: { orderBy: { createdAt: "desc" } },
      documentoReferencia: { select: { id: true, serie: true, correlativo: true } },
      notasRelacionadas: { select: { id: true, serie: true, correlativo: true, tipoComprobante: true, estado: true } },
    },
  });
  if (!comprobante) {
    notFound();
  }

  const { estado, moneda } = comprobante;
  const editable = puedeEscribir(sesion.rol);
  const numero = `${comprobante.serie}-${comprobante.correlativo}`;
  const items = comprobante.items.map((item) => ({
    ...item,
    valorVenta: esOperacionGratuita(item.tipoAfectacionIgv)
      ? item.cantidad.mul(item.valorUnitario).toDecimalPlaces(2)
      : item.totalItem.minus(item.igv),
  }));
  const desglose = desglosarItemsPorAfectacion(
    items.map((i) => ({ tipoAfectacionIgv: i.tipoAfectacionIgv, valorVenta: i.valorVenta.toString() })),
  );
  const cuotas = Array.isArray(comprobante.cuotas)
    ? (comprobante.cuotas as Array<{ monto: string; fechaVencimiento: string }>)
    : [];

  const vigente = estado === "ACEPTADO" || estado === "OBSERVADO";
  const pendiente = estado === "FIRMADO" || estado === "BORRADOR";
  const bajaEnCurso = comprobante.comunicacionesBaja.some((b) => b.estado === "ENVIADO");
  const puedeBaja =
    editable &&
    vigente &&
    !bajaEnCurso &&
    esComprobanteAnulablePorBaja(comprobante.tipoComprobante, comprobante.serie);
  const puedeAnularConNota = editable && vigente && comprobante.tipoComprobante === "BOLETA";
  const base = `/dashboard/comprobantes/${comprobante.id}`;

  return (
    <>
      <Encabezado
        volver={{ href: "/dashboard/comprobantes", texto: "Comprobantes" }}
        titulo={
          <>
            <span className="cifra">{numero}</span>
            <EstadoChip estado={estado} />
          </>
        }
        descripcion={`${NOMBRE_TIPO[comprobante.tipoComprobante]} emitida el ${fechaHora(comprobante.fechaEmision)}`}
        acciones={
          <>
            {comprobante.xmlFirmado && (
              <a href={`${base}/xml`} className="btn btn-secundario">
                <FileCode2 aria-hidden />
                XML
              </a>
            )}
            {comprobante.cdrXml && (
              <a href={`${base}/cdr`} className="btn btn-secundario" title="Constancia de recepción de SUNAT">
                <FileCheck2 aria-hidden />
                CDR
              </a>
            )}
            {comprobante.hashDigest && (
              <a href={`${base}/pdf`} target="_blank" rel="noreferrer" className="btn btn-primario">
                <FileText aria-hidden />
                Ver PDF
              </a>
            )}
          </>
        }
      />

      {pendiente && (
        <Aviso
          tono="aviso"
          titulo="SUNAT todavía no tiene este comprobante"
          accion={
            editable && (
              <FormAccion
                accion={reenviarComprobanteAction.bind(null, comprobante.id)}
                boton={
                  <>
                    <Send aria-hidden />
                    Enviar a SUNAT
                  </>
                }
                enviando="Enviando…"
              />
            )
          }
        >
          <p>{ultimoError(comprobante.eventos) ?? "El envío se interrumpió antes de terminar."}</p>
          <p>El número {numero} ya está reservado: al reintentar se usa el mismo.</p>
        </Aviso>
      )}

      {estado === "ENVIADO" && (
        <Aviso tono="info" titulo="Envío en curso">
          Se envió a SUNAT y falta su respuesta. Recarga la página en unos segundos.
        </Aviso>
      )}

      {comprobante.cdrDescripcion && (
        <Aviso
          tono={estado === "RECHAZADO" ? "error" : estado === "OBSERVADO" ? "aviso" : "ok"}
          titulo={`Respuesta de SUNAT (código ${comprobante.cdrCodigoRespuesta})`}
        >
          <p className="[overflow-wrap:anywhere]">{comprobante.cdrDescripcion}</p>
          {estado === "RECHAZADO" && (
            <p>Un comprobante rechazado no tiene validez. Corrige el dato y emite uno nuevo.</p>
          )}
        </Aviso>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <Panel titulo="Detalle" sinRelleno>
            <Tabla etiqueta="Ítems del comprobante">
              <thead>
                <tr>
                  <th>Descripción</th>
                  <th className="num">Cantidad</th>
                  <th className="num">Valor unit.</th>
                  <th className="num">Importe</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="min-w-44">
                      {item.descripcion}
                      <span className="block text-xs text-tinta-suave">Afectación {item.tipoAfectacionIgv}</span>
                    </td>
                    <td className="num">
                      {item.cantidad.toString()} {item.unidadMedida}
                    </td>
                    <td className="num">{item.valorUnitario.toFixed(3).replace(/0$/, "")}</td>
                    <td className="num font-semibold">{item.valorVenta.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </Tabla>
            <div className="border-t border-linea p-5">
              <Totales
                moneda={moneda}
                {...desglose}
                igv={Number(comprobante.igv)}
                total={Number(comprobante.total)}
                className="ml-auto max-w-xs"
              />
            </div>
          </Panel>

          {(puedeBaja || puedeAnularConNota || comprobante.comunicacionesBaja.length > 0) && (
            <Panel titulo="Anulación">
              <div className="space-y-5">
                {comprobante.comunicacionesBaja.map((baja) => (
                  <div key={baja.id} className="space-y-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="cifra font-semibold">{baja.identificador}</span>
                      <EstadoChip estado={baja.estado} />
                      {baja.cdrDescripcion && <span className="text-tinta-suave">{baja.cdrDescripcion}</span>}
                    </div>
                    {editable && baja.estado === "ENVIADO" && baja.ticket && (
                      <FormAccion
                        accion={consultarEstadoBajaAction.bind(null, baja.id)}
                        boton="Consultar en SUNAT"
                        enviando="Consultando…"
                        claseBoton="btn-secundario"
                      />
                    )}
                  </div>
                ))}

                {puedeBaja && (
                  <FormAccion
                    accion={darDeBajaComprobanteAction.bind(null, comprobante.id)}
                    boton="Comunicar baja"
                    enviando="Enviando a SUNAT…"
                    claseBoton="btn-peligro"
                    className="space-y-4"
                    confirmar={{
                      titulo: `¿Anular ${numero}?`,
                      mensaje: "Se enviará la comunicación de baja a SUNAT. No se puede revertir.",
                      boton: "Sí, anular",
                      peligro: true,
                    }}
                  >
                    <Campo
                      etiqueta="Motivo de la baja"
                      ayuda="SUNAT acepta bajas hasta 7 días después de la emisión."
                    >
                      <input
                        name="motivo"
                        required
                        minLength={3}
                        maxLength={100}
                        placeholder="Ej. Error en el monto facturado"
                        className="control"
                      />
                    </Campo>
                  </FormAccion>
                )}

                {puedeAnularConNota && (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="max-w-[48ch] text-tinta-suave">
                      Las boletas se anulan emitiendo una nota de crédito con el motivo 01, Anulación de la operación.
                    </p>
                    <Link
                      href={`/dashboard/comprobantes/nuevo?tipo=NOTA_CREDITO&ref=${comprobante.id}`}
                      className="btn btn-secundario"
                    >
                      Crear nota de crédito
                    </Link>
                  </div>
                )}
              </div>
            </Panel>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <Panel titulo="Datos">
            <dl className="space-y-4">
              <Dato etiqueta="Cliente">
                {comprobante.clienteRazonSocial}
                <span className="cifra block font-normal text-tinta-suave">
                  {documentoIdentidad(comprobante.clienteTipoDoc, comprobante.clienteNumDoc)}
                </span>
              </Dato>
              <Dato etiqueta="Forma de pago">
                {comprobante.condicionPago === "Credito" ? "Crédito" : "Contado"}
                {cuotas.length > 0 && (
                  <ol className="cifra mt-1 space-y-0.5 font-normal text-tinta-suave">
                    {cuotas.map((cuota, i) => (
                      <li key={i} className="flex justify-between gap-2">
                        <span>{fechaIsoCorta(cuota.fechaVencimiento)}</span>
                        <span>{monto(cuota.monto, moneda)}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </Dato>
              {comprobante.documentoReferencia && (
                <Dato etiqueta="Afecta a">
                  <Link href={`/dashboard/comprobantes/${comprobante.documentoReferencia.id}`} className="enlace cifra">
                    {comprobante.documentoReferencia.serie}-{comprobante.documentoReferencia.correlativo}
                  </Link>
                </Dato>
              )}
              {comprobante.notasRelacionadas.length > 0 && (
                <Dato etiqueta="Notas relacionadas">
                  <ul className="space-y-1.5">
                    {comprobante.notasRelacionadas.map((nota) => (
                      <li key={nota.id} className="flex flex-wrap items-center gap-2">
                        <Link href={`/dashboard/comprobantes/${nota.id}`} className="enlace cifra">
                          {nota.serie}-{nota.correlativo}
                        </Link>
                        <EstadoChip estado={nota.estado} />
                      </li>
                    ))}
                  </ul>
                </Dato>
              )}
              <Dato etiqueta="Fecha de emisión">{fecha(comprobante.fechaEmision)}</Dato>
            </dl>
          </Panel>
          <Bitacora eventos={comprobante.eventos} />
        </div>
      </div>
    </>
  );
}
