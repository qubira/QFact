import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { prisma } from "@/server/db/client";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { EstadoBadge } from "./EstadoBadge";
import { ConteoMensualBanner } from "./ConteoMensualBanner";
import { CertificadoVencimientoBanner } from "./CertificadoVencimientoBanner";

export default async function DashboardPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return <p className="text-sm text-gray-600">Todavía no hay un emisor registrado para tu cuenta.</p>;
  }

  const comprobantes = await prisma.comprobante.findMany({
    where: { emisorId: emisor.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Comprobantes</h1>
          <p className="text-sm text-gray-500">
            {emisor.razonSocial} — RUC {emisor.ruc} · Ambiente {emisor.ambienteSunat}
          </p>
        </div>
        <Link
          href="/dashboard/comprobantes/nuevo"
          className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white"
        >
          + Nuevo comprobante
        </Link>
      </div>

      <ConteoMensualBanner emisorId={emisor.id} />
      <CertificadoVencimientoBanner emisorId={emisor.id} />

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Comprobante</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Cliente</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Fecha</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Total</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {comprobantes.map((c) => (
              <tr key={c.id} className="hover:bg-gray-50">
                <td className="px-4 py-2">
                  <Link href={`/dashboard/comprobantes/${c.id}`} className="font-medium text-gray-900 hover:underline">
                    {c.serie}-{c.correlativo}
                  </Link>
                </td>
                <td className="px-4 py-2 text-gray-700">{c.clienteRazonSocial}</td>
                <td className="px-4 py-2 text-gray-700">{formatearFechaPeru(c.fechaEmision)}</td>
                <td className="px-4 py-2 text-right text-gray-700">
                  {c.moneda} {c.total.toFixed(2)}
                </td>
                <td className="px-4 py-2">
                  <EstadoBadge estado={c.estado} />
                </td>
              </tr>
            ))}
            {comprobantes.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  Todavía no hay comprobantes.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
