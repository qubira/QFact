import Link from "next/link";
import { redirect } from "next/navigation";
import { EstadoComprobante, Prisma, TipoComprobante } from "@/generated/prisma/client";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { prisma } from "@/server/db/client";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";
import { etiquetaTipoContribuyente } from "@/server/sunat/ruc";
import { EstadoBadge } from "./EstadoBadge";
import { ConteoMensualBanner } from "./ConteoMensualBanner";
import { CertificadoVencimientoBanner } from "./CertificadoVencimientoBanner";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string; estado?: string; q?: string }>;
}) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return <p className="text-sm text-gray-600">Todavía no hay un emisor registrado para tu cuenta.</p>;
  }

  const params = await searchParams;
  const tipoFiltro =
    params.tipo && Object.values(TipoComprobante).includes(params.tipo as TipoComprobante)
      ? (params.tipo as TipoComprobante)
      : undefined;
  const estadoFiltro =
    params.estado && Object.values(EstadoComprobante).includes(params.estado as EstadoComprobante)
      ? (params.estado as EstadoComprobante)
      : undefined;
  const query = params.q?.trim() || "";

  const where: Prisma.ComprobanteWhereInput = {
    emisorId: emisor.id,
    ...(tipoFiltro ? { tipoComprobante: tipoFiltro } : {}),
    ...(estadoFiltro ? { estado: estadoFiltro } : {}),
    ...(query
      ? {
          OR: [
            { serie: { contains: query, mode: "insensitive" } },
            { clienteRazonSocial: { contains: query, mode: "insensitive" } },
            { clienteNumDoc: { contains: query, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const comprobantes = await prisma.comprobante.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const infoRegimen = REGIMENES_TRIBUTARIOS[emisor.regimenTributario];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Comprobantes</h1>
          <p className="text-sm text-gray-500">
            {emisor.razonSocial} — RUC {emisor.ruc} ({etiquetaTipoContribuyente(emisor.ruc)}) ·{" "}
            <span className="font-medium text-gray-700">{infoRegimen.nombreCorto}</span> · Ambiente{" "}
            {emisor.ambienteSunat}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/tributos"
            className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Ver tributos del mes
          </Link>
          <Link
            href="/dashboard/comprobantes/nuevo"
            className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-800"
          >
            + Nuevo comprobante
          </Link>
        </div>
      </div>

      <ConteoMensualBanner emisorId={emisor.id} />
      <CertificadoVencimientoBanner emisorId={emisor.id} />

      <form method="GET" className="mb-4 flex flex-wrap items-center gap-2">
        <input
          name="q"
          defaultValue={query}
          placeholder="Buscar por cliente, RUC/DNI o serie..."
          className="w-64 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900"
        />
        <select
          name="tipo"
          defaultValue={tipoFiltro ?? ""}
          className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
        >
          <option value="">Todos los tipos</option>
          <option value="FACTURA">Factura</option>
          <option value="BOLETA">Boleta</option>
          <option value="NOTA_CREDITO">Nota de Crédito</option>
          <option value="NOTA_DEBITO">Nota de Débito</option>
        </select>
        <select
          name="estado"
          defaultValue={estadoFiltro ?? ""}
          className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
        >
          <option value="">Todos los estados</option>
          <option value="ACEPTADO">ACEPTADO</option>
          <option value="OBSERVADO">OBSERVADO</option>
          <option value="RECHAZADO">RECHAZADO</option>
          <option value="ANULADO">ANULADO</option>
          <option value="FIRMADO">FIRMADO</option>
          <option value="BORRADOR">BORRADOR</option>
        </select>
        <button
          type="submit"
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Filtrar
        </button>
        {(query || tipoFiltro || estadoFiltro) && (
          <Link href="/dashboard" className="text-sm text-gray-500 underline hover:text-gray-700">
            Limpiar
          </Link>
        )}
      </form>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Comprobante</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Tipo</th>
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
                <td className="px-4 py-2 text-xs text-gray-500">{c.tipoComprobante.replace("_", " ")}</td>
                <td className="px-4 py-2 text-gray-700">
                  {c.clienteRazonSocial}
                  <span className="ml-1.5 text-xs text-gray-400">({c.clienteNumDoc})</span>
                </td>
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
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  No se encontraron comprobantes.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
