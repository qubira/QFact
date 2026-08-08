import { notFound, redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { prisma } from "@/server/db/client";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { DESCRIPCION_MOTIVO_TRASLADO } from "@/server/sunat/catalogs/catalogo20";
import { esTransportePublico } from "@/server/sunat/catalogs/catalogo18";
import { EstadoBadge } from "@/app/dashboard/EstadoBadge";
import { ReenviarGuiaRemisionButton } from "./ReenviarGuiaRemisionButton";
import { ConsultarEstadoButton } from "./ConsultarEstadoButton";

export default async function GuiaRemisionDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const { id } = await params;
  const guia = await prisma.guiaRemision.findUnique({
    where: { id },
    include: { items: true, emisor: true, eventos: { orderBy: { createdAt: "asc" } } },
  });

  if (!guia || guia.emisor.tenantId !== sesion.tenantId) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">
            {guia.serie}-{guia.correlativo}
          </h1>
          <p className="text-sm text-gray-500">
            {guia.destinatarioRazonSocial} · {formatearFechaPeru(guia.fechaEmision)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <EstadoBadge estado={guia.estado} />
          {guia.estado === "FIRMADO" && <ReenviarGuiaRemisionButton id={guia.id} />}
          {guia.estado === "ENVIADO" && guia.ticket && <ConsultarEstadoButton id={guia.id} />}
          {guia.hashDigest && (
            <a
              href={`/dashboard/guias-remision/${guia.id}/pdf`}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              Descargar PDF
            </a>
          )}
        </div>
      </div>

      {guia.estado === "FIRMADO" && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Esta guía está firmada pero no se confirmó el envío a SUNAT. Usa &quot;Reintentar envío&quot; para volver a
          intentarlo.
        </div>
      )}

      {guia.estado === "ENVIADO" && guia.ticket && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          SUNAT todavía está procesando esta guía (ticket {guia.ticket}) — el envío es asíncrono. Usa &quot;Consultar
          estado&quot; en unos segundos.
        </div>
      )}

      {guia.cdrDescripcion && (
        <div className="rounded-md border border-gray-200 bg-white p-4 text-sm text-gray-700">
          <p className="font-medium text-gray-900">Respuesta de SUNAT</p>
          <p>Código: {guia.cdrCodigoRespuesta}</p>
          <p>{guia.cdrDescripcion}</p>
        </div>
      )}

      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <dt className="text-gray-500">Destinatario</dt>
          <dd className="text-gray-900">
            {guia.destinatarioRazonSocial} ({guia.destinatarioTipoDoc} {guia.destinatarioNumDoc})
          </dd>
          <dt className="text-gray-500">Motivo de traslado</dt>
          <dd className="text-gray-900">{DESCRIPCION_MOTIVO_TRASLADO[guia.motivoTraslado] ?? guia.motivoTraslado}</dd>
          <dt className="text-gray-500">Fecha inicio traslado</dt>
          <dd className="text-gray-900">{formatearFechaPeru(guia.fechaInicioTraslado)}</dd>
          <dt className="text-gray-500">Peso bruto total</dt>
          <dd className="text-gray-900">
            {guia.pesoBrutoTotal.toString()} {guia.pesoBrutoUnidadMedida}
          </dd>
          <dt className="text-gray-500">Punto de partida</dt>
          <dd className="text-gray-900">
            {guia.partidaDireccion} (Ubigeo {guia.partidaUbigeo})
          </dd>
          <dt className="text-gray-500">Punto de llegada</dt>
          <dd className="text-gray-900">
            {guia.llegadaDireccion} (Ubigeo {guia.llegadaUbigeo})
          </dd>
          <dt className="text-gray-500">Modalidad de traslado</dt>
          <dd className="text-gray-900">
            {esTransportePublico(guia.modalidadTraslado)
              ? `Transporte público — ${guia.transportistaRazonSocial} (${guia.transportistaTipoDoc} ${guia.transportistaNumDoc})`
              : `Transporte privado — Placa ${guia.vehiculoPlaca}, conductor ${guia.conductorNombres}`}
          </dd>
        </dl>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Descripción</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Cant.</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Unidad</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {guia.items.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-2 text-gray-700">{item.descripcion}</td>
                <td className="px-4 py-2 text-right text-gray-700">{item.cantidad.toString()}</td>
                <td className="px-4 py-2 text-gray-700">{item.unidadMedida}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h2 className="mb-2 text-sm font-semibold text-gray-900">Bitácora</h2>
        <ul className="space-y-1 text-sm text-gray-600">
          {guia.eventos.map((evento) => (
            <li key={evento.id}>
              {evento.createdAt.toISOString()} — {evento.estadoAnterior ?? "—"} → {evento.estadoNuevo}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
