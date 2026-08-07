import { listarComprobantesProblematicosGlobal } from "@/server/comprobantes/listar";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { EstadoBadge } from "@/app/dashboard/EstadoBadge";

export default async function ComprobantesAdminPage() {
  const comprobantes = await listarComprobantesProblematicosGlobal();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Comprobantes con problemas</h1>
        <p className="text-sm text-gray-500">
          Rechazados, observados por SUNAT, o atascados más de una hora en ENVIADO/FIRMADO — de todos los tenants.
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Tenant</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Emisor</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Comprobante</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Fecha emisión</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Estado</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Respuesta SUNAT</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Actualizado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {comprobantes.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-2 text-gray-900">{c.emisor.tenant.nombreComercial}</td>
                <td className="px-4 py-2 text-gray-700">{c.emisor.ruc}</td>
                <td className="px-4 py-2 text-gray-700">
                  {c.serie}-{c.correlativo} · {c.clienteRazonSocial}
                </td>
                <td className="px-4 py-2 text-gray-700">{formatearFechaPeru(c.fechaEmision)}</td>
                <td className="px-4 py-2">
                  <EstadoBadge estado={c.estado} />
                </td>
                <td className="px-4 py-2 text-gray-700">
                  {c.cdrCodigoRespuesta ? `${c.cdrCodigoRespuesta} — ${c.cdrDescripcion}` : "—"}
                </td>
                <td className="px-4 py-2 text-gray-500">{c.updatedAt.toISOString()}</td>
              </tr>
            ))}
            {comprobantes.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                  Sin comprobantes con problemas ahora mismo.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
