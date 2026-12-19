import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { prisma } from "@/server/db/client";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { desglosarItemsPorAfectacion } from "@/server/comprobantes/calculos";
import { esComprobanteAnulablePorBaja } from "@/server/comprobantes/bajas";
import { esOperacionGratuita } from "@/server/sunat/catalogs/tipoAfectacionIgv";
import { EstadoBadge } from "@/app/dashboard/EstadoBadge";
import { ReenviarButton } from "./ReenviarButton";
import { BajaComprobanteForm } from "./BajaComprobanteForm";
import { consultarEstadoBajaAction } from "./actions";

export default async function ComprobanteDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const { id } = await params;
  const comprobante = await prisma.comprobante.findUnique({
    where: { id },
    include: {
      items: { orderBy: { numeroItem: "asc" } },
      emisor: true,
      eventos: { orderBy: { createdAt: "asc" } },
      comunicacionesBaja: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!comprobante || comprobante.emisor.tenantId !== sesion.tenantId) {
    notFound();
  }

  const itemsConValor = comprobante.items.map((item) => ({
    tipoAfectacionIgv: item.tipoAfectacionIgv,
    valorVenta: esOperacionGratuita(item.tipoAfectacionIgv)
      ? item.cantidad.mul(item.valorUnitario).toDecimalPlaces(2).toString()
      : item.totalItem.minus(item.igv).toString(),
  }));
  const desglose = desglosarItemsPorAfectacion(itemsConValor);

  const cuotas = Array.isArray(comprobante.cuotas)
    ? (comprobante.cuotas as Array<{ monto: string; fechaVencimiento: string }>)
    : [];

  const puedeBaja =
    (comprobante.estado === "ACEPTADO" || comprobante.estado === "OBSERVADO") &&
    esComprobanteAnulablePorBaja(comprobante.tipoComprobante, comprobante.serie);

  const esBoletaAceptada =
    comprobante.tipoComprobante === "BOLETA" &&
    (comprobante.estado === "ACEPTADO" || comprobante.estado === "OBSERVADO");

  const bajaPendiente = comprobante.comunicacionesBaja.find((b) => b.estado === "ENVIADO");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">
            {comprobante.serie}-{comprobante.correlativo}
          </h1>
          <p className="text-sm text-gray-500">
            {comprobante.clienteRazonSocial} ({comprobante.clienteNumDoc}) ·{" "}
            {formatearFechaPeru(comprobante.fechaEmision)} · {comprobante.condicionPago}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <EstadoBadge estado={comprobante.estado} />
          {(comprobante.estado === "FIRMADO" || comprobante.estado === "BORRADOR") && (
            <ReenviarButton id={comprobante.id} esBorrador={comprobante.estado === "BORRADOR"} />
          )}
          {comprobante.hashDigest && (
            <a
              href={`/dashboard/comprobantes/${comprobante.id}/pdf`}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              PDF
            </a>
          )}
          {comprobante.xmlFirmado && (
            <a
              href={`/dashboard/comprobantes/${comprobante.id}/xml`}
              className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              XML
            </a>
          )}
          {comprobante.cdrXml && (
            <a
              href={`/dashboard/comprobantes/${comprobante.id}/cdr`}
              className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              CDR
            </a>
          )}
        </div>
      </div>

      {(comprobante.estado === "FIRMADO" || comprobante.estado === "BORRADOR") && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {comprobante.estado === "BORRADOR"
            ? "Este comprobante quedó en BORRADOR (aún sin firmar — verifica que tengas certificado digital vigente y credenciales SOL cargadas). Usa 'Firmar y enviar a SUNAT' para completar el envío."
            : "Este comprobante está firmado pero no se confirmó el envío a SUNAT (probablemente un corte de red). El correlativo ya está reservado; usa 'Reintentar envío a SUNAT' para reenviarlo."}
        </div>
      )}

      {comprobante.cdrDescripcion && (
        <div className="rounded-md border border-gray-200 bg-white p-4 text-sm text-gray-700">
          <p className="font-medium text-gray-900">Respuesta de SUNAT</p>
          <p>Código: {comprobante.cdrCodigoRespuesta}</p>
          <p>{comprobante.cdrDescripcion}</p>
        </div>
      )}

      {cuotas.length > 0 && (
        <div className="rounded-md border border-gray-200 bg-white p-4 text-sm">
          <p className="mb-2 font-medium text-gray-900">Cronograma de cuotas (Crédito)</p>
          <ul className="space-y-1 text-xs text-gray-700">
            {cuotas.map((c, idx) => (
              <li key={idx}>
                Cuota {idx + 1}: {comprobante.moneda} {Number(c.monto).toFixed(2)} — Vence {c.fechaVencimiento}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Descripción</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Afect.</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Cant.</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">V. Unit.</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Importe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {comprobante.items.map((item) => {
              const valorNeto = esOperacionGratuita(item.tipoAfectacionIgv)
                ? item.cantidad.mul(item.valorUnitario).toFixed(2)
                : item.totalItem.minus(item.igv).toFixed(2);
              return (
                <tr key={item.id}>
                  <td className="px-4 py-2 text-gray-700">{item.descripcion}</td>
                  <td className="px-4 py-2 text-xs text-gray-500">{item.tipoAfectacionIgv}</td>
                  <td className="px-4 py-2 text-right text-gray-700">{item.cantidad.toString()}</td>
                  <td className="px-4 py-2 text-right text-gray-700">{item.valorUnitario.toFixed(2)}</td>
                  <td className="px-4 py-2 text-right text-gray-700">{valorNeto}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="border-t border-gray-200 px-4 py-3 text-right text-sm">
          {desglose.opGravadas > 0 && (
            <p className="text-gray-500">
              Op. Gravada: {comprobante.moneda} {desglose.opGravadas.toFixed(2)}
            </p>
          )}
          {desglose.opExoneradas > 0 && (
            <p className="text-gray-500">
              Op. Exonerada: {comprobante.moneda} {desglose.opExoneradas.toFixed(2)}
            </p>
          )}
          {desglose.opInafectas > 0 && (
            <p className="text-gray-500">
              Op. Inafecta: {comprobante.moneda} {desglose.opInafectas.toFixed(2)}
            </p>
          )}
          {desglose.opExportacion > 0 && (
            <p className="text-gray-500">
              Op. Exportación: {comprobante.moneda} {desglose.opExportacion.toFixed(2)}
            </p>
          )}
          {desglose.opGratuitas > 0 && (
            <p className="text-gray-400">
              Op. Gratuita (ref.): {comprobante.moneda} {desglose.opGratuitas.toFixed(2)}
            </p>
          )}
          <p className="text-gray-500">
            IGV: {comprobante.moneda} {comprobante.igv.toFixed(2)}
          </p>
          <p className="font-semibold text-gray-900">
            Total: {comprobante.moneda} {comprobante.total.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Anulación / Comunicación de Baja */}
      {(puedeBaja || esBoletaAceptada || comprobante.comunicacionesBaja.length > 0) && (
        <section className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
          <h2 className="text-sm font-semibold text-gray-900">Anulación ante SUNAT</h2>

          {comprobante.comunicacionesBaja.length > 0 && (
            <div className="space-y-2 text-xs text-gray-700">
              {comprobante.comunicacionesBaja.map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-gray-50 p-2.5">
                  <div>
                    <span className="font-medium text-gray-900">{b.identificador}</span> — Estado: {b.estado}
                    {b.ticket && <span className="ml-2 text-gray-500">Ticket: {b.ticket}</span>}
                    {b.cdrDescripcion && <p className="text-gray-600">{b.cdrDescripcion}</p>}
                  </div>
                  {b.estado === "ENVIADO" && b.ticket && (
                    <form action={consultarEstadoBajaAction.bind(null, b.id, comprobante.id)}>
                      <button
                        type="submit"
                        className="rounded border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-800 hover:bg-gray-100"
                      >
                        Consultar estado de baja
                      </button>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}

          {puedeBaja && !bajaPendiente && (
            <BajaComprobanteForm
              comprobanteId={comprobante.id}
              numero={`${comprobante.serie}-${comprobante.correlativo}`}
            />
          )}

          {esBoletaAceptada && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
              <p>
                En SUNAT las Boletas de Venta se anulan emitiendo una <strong>Nota de Crédito</strong> con motivo{" "}
                <em>01 — Anulación de la operación</em>.
              </p>
              <Link
                href={`/dashboard/comprobantes/nuevo?tipo=NOTA_CREDITO&ref=${comprobante.id}`}
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-100"
              >
                Anular con Nota de Crédito
              </Link>
            </div>
          )}
        </section>
      )}

      <div>
        <h2 className="mb-2 text-sm font-semibold text-gray-900">Bitácora</h2>
        <ul className="space-y-1 text-sm text-gray-600">
          {comprobante.eventos.map((evento) => (
            <li key={evento.id}>
              {evento.createdAt.toISOString()} — {evento.estadoAnterior ?? "—"} → {evento.estadoNuevo}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
