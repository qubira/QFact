import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { listarGuiasRemision } from "@/server/guiasRemision/listar";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { EstadoBadge } from "../EstadoBadge";

export default async function GuiasRemisionPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return <p className="text-sm text-gray-600">Todavía no hay un emisor registrado para tu cuenta.</p>;
  }

  const guias = await listarGuiasRemision(emisor.id);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Guías de Remisión</h1>
          <p className="text-sm text-gray-500">
            {emisor.razonSocial} — RUC {emisor.ruc}
          </p>
        </div>
        <Link
          href="/dashboard/guias-remision/nueva"
          className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white"
        >
          + Nueva Guía
        </Link>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Guía</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Destinatario</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Fecha</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {guias.map((g) => (
              <tr key={g.id} className="hover:bg-gray-50">
                <td className="px-4 py-2">
                  <Link href={`/dashboard/guias-remision/${g.id}`} className="font-medium text-gray-900 hover:underline">
                    {g.serie}-{g.correlativo}
                  </Link>
                </td>
                <td className="px-4 py-2 text-gray-700">{g.destinatarioRazonSocial}</td>
                <td className="px-4 py-2 text-gray-700">{formatearFechaPeru(g.fechaEmision)}</td>
                <td className="px-4 py-2">
                  <EstadoBadge estado={g.estado} />
                </td>
              </tr>
            ))}
            {guias.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-gray-400">
                  Todavía no hay guías de remisión.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
