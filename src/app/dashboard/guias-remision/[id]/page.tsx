import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FileText, RefreshCw, Send } from "lucide-react";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { puedeEscribir } from "@/lib/auth/permisos";
import { prisma } from "@/server/db/client";
import { documentoIdentidad } from "@/lib/etiquetas";
import { fecha, fechaHora } from "@/lib/formato";
import { DESCRIPCION_MOTIVO_TRASLADO } from "@/server/sunat/catalogs/catalogo20";
import { esTransportePublico } from "@/server/sunat/catalogs/catalogo18";
import { Bitacora, ultimoError } from "@/components/Bitacora";
import { FormAccion } from "@/components/formulario";
import { Aviso, Dato, Encabezado, EstadoChip, Panel, Tabla } from "@/components/ui";
import { consultarEstadoGuiaRemisionAction, reenviarGuiaRemisionAction } from "./actions";

export const metadata: Metadata = { title: "Guía de remisión" };

export default async function GuiaRemisionDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const { id } = await params;
  const guia = await prisma.guiaRemision.findFirst({
    where: { id, emisor: { tenantId: sesion.tenantId } },
    include: {
      items: true,
      eventos: { orderBy: { createdAt: "asc" } },
      documentoRelacionado: { select: { id: true, serie: true, correlativo: true } },
    },
  });
  if (!guia) {
    notFound();
  }

  const editable = puedeEscribir(sesion.rol);
  const { estado } = guia;
  const publico = esTransportePublico(guia.modalidadTraslado);

  return (
    <>
      <Encabezado
        volver={{ href: "/dashboard/guias-remision", texto: "Guías de remisión" }}
        titulo={
          <>
            <span className="cifra">
              {guia.serie}-{guia.correlativo}
            </span>
            <EstadoChip estado={estado} />
          </>
        }
        descripcion={`Emitida el ${fechaHora(guia.fechaEmision)}`}
        acciones={
          guia.hashDigest && (
            <a
              href={`/dashboard/guias-remision/${guia.id}/pdf`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-primario"
            >
              <FileText aria-hidden />
              Ver PDF
            </a>
          )
        }
      />

      {(estado === "FIRMADO" || estado === "BORRADOR") && (
        <Aviso
          tono="aviso"
          titulo="SUNAT todavía no tiene esta guía"
          accion={
            editable && (
              <FormAccion
                accion={reenviarGuiaRemisionAction.bind(null, guia.id)}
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
          <p>{ultimoError(guia.eventos) ?? "El envío se interrumpió antes de terminar."}</p>
          <p>No inicies el traslado hasta que SUNAT la acepte.</p>
        </Aviso>
      )}

      {estado === "ENVIADO" && (
        <Aviso
          tono="info"
          titulo="SUNAT está procesando la guía"
          accion={
            editable &&
            guia.ticket && (
              <FormAccion
                accion={consultarEstadoGuiaRemisionAction.bind(null, guia.id)}
                boton={
                  <>
                    <RefreshCw aria-hidden />
                    Consultar
                  </>
                }
                enviando="Consultando…"
                claseBoton="btn-secundario"
              />
            )
          }
        >
          Suele tardar unos segundos.{guia.ticket && ` Ticket ${guia.ticket}.`}
        </Aviso>
      )}

      {guia.cdrDescripcion && (
        <Aviso
          tono={estado === "RECHAZADO" ? "error" : estado === "OBSERVADO" ? "aviso" : "ok"}
          titulo={`Respuesta de SUNAT (código ${guia.cdrCodigoRespuesta})`}
        >
          <p className="[overflow-wrap:anywhere]">{guia.cdrDescripcion}</p>
        </Aviso>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-6">
          <Panel titulo="Traslado">
            <dl className="grid gap-5 sm:grid-cols-2">
              <Dato etiqueta="Punto de partida">
                {guia.partidaDireccion}
                <span className="cifra block font-normal text-tinta-suave">Ubigeo {guia.partidaUbigeo}</span>
              </Dato>
              <Dato etiqueta="Punto de llegada">
                {guia.llegadaDireccion}
                <span className="cifra block font-normal text-tinta-suave">Ubigeo {guia.llegadaUbigeo}</span>
              </Dato>
              <Dato etiqueta="Inicio del traslado">{fecha(guia.fechaInicioTraslado)}</Dato>
              <Dato etiqueta="Motivo">
                {DESCRIPCION_MOTIVO_TRASLADO[guia.motivoTraslado] ?? guia.motivoTraslado}
                {guia.motivoTrasladoDescripcion && (
                  <span className="block font-normal text-tinta-suave">{guia.motivoTrasladoDescripcion}</span>
                )}
              </Dato>
              <Dato etiqueta="Peso bruto">
                {guia.pesoBrutoTotal.toString()} {guia.pesoBrutoUnidadMedida === "TNE" ? "t" : "kg"}
                {guia.numeroBultos ? `, ${guia.numeroBultos} bultos` : ""}
              </Dato>
              <Dato etiqueta={publico ? "Transportista" : "Vehículo y conductor"}>
                {publico ? guia.transportistaRazonSocial : `Placa ${guia.vehiculoPlaca}`}
                <span className="cifra block font-normal text-tinta-suave">
                  {publico
                    ? documentoIdentidad(guia.transportistaTipoDoc, guia.transportistaNumDoc)
                    : `${guia.conductorNombres}, ${documentoIdentidad(guia.conductorTipoDoc, guia.conductorNumDoc)}`}
                </span>
              </Dato>
            </dl>
          </Panel>

          <Panel titulo="Bienes" sinRelleno>
            <Tabla etiqueta="Bienes a trasladar">
              <thead>
                <tr>
                  <th>Descripción</th>
                  <th>Código</th>
                  <th className="num">Cantidad</th>
                </tr>
              </thead>
              <tbody>
                {guia.items.map((item) => (
                  <tr key={item.id}>
                    <td className="min-w-44">{item.descripcion}</td>
                    <td>{item.codigoProducto ?? "—"}</td>
                    <td className="num">
                      {item.cantidad.toString()} {item.unidadMedida}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Tabla>
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <Panel titulo="Datos">
            <dl className="space-y-4">
              <Dato etiqueta="Destinatario">
                {guia.destinatarioRazonSocial}
                <span className="cifra block font-normal text-tinta-suave">
                  {documentoIdentidad(guia.destinatarioTipoDoc, guia.destinatarioNumDoc)}
                </span>
              </Dato>
              {guia.documentoRelacionado && (
                <Dato etiqueta="Comprobante que la sustenta">
                  <Link
                    href={`/dashboard/comprobantes/${guia.documentoRelacionado.id}`}
                    className="enlace cifra"
                  >
                    {guia.documentoRelacionado.serie}-{guia.documentoRelacionado.correlativo}
                  </Link>
                </Dato>
              )}
            </dl>
          </Panel>
          <Bitacora eventos={guia.eventos} />
        </div>
      </div>
    </>
  );
}
