import { listarComprobantesProblematicosGlobal } from "@/server/comprobantes/listar";
import { listarGuiasRemisionProblematicasGlobal } from "@/server/guiasRemision/listar";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { EstadoBadge } from "@/app/dashboard/EstadoBadge";
import type { EstadoComprobante } from "@/generated/prisma/client";

interface FilaProblema {
  id: string;
  tipo: "Comprobante" | "Guía de Remisión";
  tenant: string;
  ruc: string;
  etiqueta: string;
  fechaEmision: Date;
  estado: EstadoComprobante;
  respuestaSunat: string;
  updatedAt: Date;
}

export default async function ComprobantesAdminPage() {
  const [comprobantes, guias] = await Promise.all([
    listarComprobantesProblematicosGlobal(),
    listarGuiasRemisionProblematicasGlobal(),
  ]);

  const filas: FilaProblema[] = [
    ...comprobantes.map((c): FilaProblema => ({
      id: c.id,
      tipo: "Comprobante",
      tenant: c.emisor.tenant.nombreComercial,
      ruc: c.emisor.ruc,
      etiqueta: `${c.serie}-${c.correlativo} · ${c.clienteRazonSocial}`,
      fechaEmision: c.fechaEmision,
      estado: c.estado,
      respuestaSunat: c.cdrCodigoRespuesta ? `${c.cdrCodigoRespuesta} — ${c.cdrDescripcion}` : "—",
      updatedAt: c.updatedAt,
    })),
    ...guias.map((g): FilaProblema => ({
      id: g.id,
      tipo: "Guía de Remisión",
      tenant: g.emisor.tenant.nombreComercial,
      ruc: g.emisor.ruc,
      etiqueta: `${g.serie}-${g.correlativo} · ${g.destinatarioRazonSocial}`,
      fechaEmision: g.fechaEmision,
      estado: g.estado,
      respuestaSunat: g.cdrCodigoRespuesta ? `${g.cdrCodigoRespuesta} — ${g.cdrDescripcion}` : g.ticket ? `ticket ${g.ticket}` : "—",
      updatedAt: g.updatedAt,
    })),
  ].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Comprobantes con problemas</h1>
        <p className="text-sm text-gray-500">
          Rechazados, observados por SUNAT, o atascados más de una hora en ENVIADO/FIRMADO — de todos los tenants,
          comprobantes de pago y Guías de Remisión.
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Tipo</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Tenant</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Emisor</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Documento</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Fecha emisión</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Estado</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Respuesta SUNAT</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Actualizado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filas.map((f) => (
              <tr key={`${f.tipo}-${f.id}`}>
                <td className="px-4 py-2 text-gray-500">{f.tipo}</td>
                <td className="px-4 py-2 text-gray-900">{f.tenant}</td>
                <td className="px-4 py-2 text-gray-700">{f.ruc}</td>
                <td className="px-4 py-2 text-gray-700">{f.etiqueta}</td>
                <td className="px-4 py-2 text-gray-700">{formatearFechaPeru(f.fechaEmision)}</td>
                <td className="px-4 py-2">
                  <EstadoBadge estado={f.estado} />
                </td>
                <td className="px-4 py-2 text-gray-700">{f.respuestaSunat}</td>
                <td className="px-4 py-2 text-gray-500">{f.updatedAt.toISOString()}</td>
              </tr>
            ))}
            {filas.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-gray-400">
                  Sin comprobantes o guías con problemas ahora mismo.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
