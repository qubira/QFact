import { notFound, redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { prisma } from "@/server/db/client";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { EstadoBadge } from "@/app/dashboard/EstadoBadge";
import { ReenviarButton } from "./ReenviarButton";

export default async function ComprobanteDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const { id } = await params;
  const comprobante = await prisma.comprobante.findUnique({
    where: { id },
    include: { items: true, emisor: true, eventos: { orderBy: { createdAt: "asc" } } },
  });

  if (!comprobante || comprobante.emisor.tenantId !== sesion.tenantId) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">
            {comprobante.serie}-{comprobante.correlativo}
          </h1>
          <p className="text-sm text-gray-500">
            {comprobante.clienteRazonSocial} · {formatearFechaPeru(comprobante.fechaEmision)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <EstadoBadge estado={comprobante.estado} />
          {comprobante.estado === "FIRMADO" && <ReenviarButton id={comprobante.id} />}
          {comprobante.hashDigest && (
            <a
              href={`/dashboard/comprobantes/${comprobante.id}/pdf`}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              Descargar PDF
            </a>
          )}
        </div>
      </div>

      {comprobante.estado === "FIRMADO" && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Este comprobante está firmado pero no se confirmó el envío a SUNAT (probablemente un corte de red, no un
          rechazo — eso hubiera quedado en estado RECHAZADO). El correlativo ya está reservado; usa &quot;Reintentar
          envío&quot; para volver a intentarlo.
        </div>
      )}

      {comprobante.cdrDescripcion && (
        <div className="rounded-md border border-gray-200 bg-white p-4 text-sm text-gray-700">
          <p className="font-medium text-gray-900">Respuesta de SUNAT</p>
          <p>Código: {comprobante.cdrCodigoRespuesta}</p>
          <p>{comprobante.cdrDescripcion}</p>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Descripción</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Cant.</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">V. Unit.</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Importe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {comprobante.items.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-2 text-gray-700">{item.descripcion}</td>
                <td className="px-4 py-2 text-right text-gray-700">{item.cantidad.toString()}</td>
                <td className="px-4 py-2 text-right text-gray-700">{item.valorUnitario.toFixed(2)}</td>
                {/* Importe neto (sin IGV) — consistente con V. Unit., que también es neto. */}
                <td className="px-4 py-2 text-right text-gray-700">{item.totalItem.minus(item.igv).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-gray-200 px-4 py-3 text-right text-sm">
          <p className="text-gray-500">
            Op. Gravada: {comprobante.moneda} {comprobante.subtotal.toFixed(2)}
          </p>
          <p className="text-gray-500">
            IGV: {comprobante.moneda} {comprobante.igv.toFixed(2)}
          </p>
          <p className="font-semibold text-gray-900">
            Total: {comprobante.moneda} {comprobante.total.toFixed(2)}
          </p>
        </div>
      </div>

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
