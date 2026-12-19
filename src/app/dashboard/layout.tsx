import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { listarEmisoresDelTenant } from "@/server/tenants/emisores";
import { prisma } from "@/server/db/client";
import { logoutAction } from "@/app/login/actions";
import { REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";
import { EmisorSelector } from "./EmisorSelector";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const sesion = await obtenerSesionActual();
  if (!sesion) {
    redirect("/login");
  }
  if (!sesion.tenantId) {
    return (
      <div className="p-8 text-sm text-gray-600">
        Tu usuario no está asociado a ningún tenant todavía. Contacta a QUBIRA.
      </div>
    );
  }

  const [tenant, emisores, emisorActual] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: sesion.tenantId } }),
    listarEmisoresDelTenant(sesion.tenantId),
    obtenerEmisorActual(sesion.tenantId),
  ]);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-3">
            <div>
              <p className="text-sm font-semibold text-gray-900">{tenant?.nombreComercial ?? "QubiraFact"}</p>
              <p className="text-xs text-gray-500">{sesion.email}</p>
            </div>
            {emisorActual && <EmisorSelector emisores={emisores} actualId={emisorActual.id} />}
            {emisorActual && (
              <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
                {REGIMENES_TRIBUTARIOS[emisorActual.regimenTributario].nombreCorto}
              </span>
            )}
          </div>
          <nav className="flex flex-wrap items-center gap-4 text-sm">
            <Link href="/dashboard" className="text-gray-700 hover:text-gray-900">
              Comprobantes
            </Link>
            <Link href="/dashboard/comprobantes/nuevo" className="text-gray-700 hover:text-gray-900">
              Nuevo comprobante
            </Link>
            <Link href="/dashboard/tributos" className="text-gray-700 hover:text-gray-900">
              Tributos RUC 10
            </Link>
            <Link href="/dashboard/guias-remision" className="text-gray-700 hover:text-gray-900">
              Guías de Remisión
            </Link>
            <Link href="/dashboard/emisor" className="text-gray-700 hover:text-gray-900">
              Emisor
            </Link>
            <Link href="/dashboard/api-keys" className="text-gray-700 hover:text-gray-900">
              API keys
            </Link>
            {sesion.rol === "TENANT_ADMIN" && (
              <Link href="/dashboard/usuarios" className="text-gray-700 hover:text-gray-900">
                Usuarios
              </Link>
            )}
            <Link href="/cuenta" className="text-gray-700 hover:text-gray-900">
              Mi cuenta
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="text-gray-500 hover:text-gray-900">
                Salir
              </button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        {tenant?.estado === "SUSPENDIDO" && (
          <div className="mb-6 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
            <p className="font-medium">Tu cuenta está suspendida.</p>
            <p>No se pueden emitir comprobantes nuevos hasta regularizar la cuenta. Contacta a QUBIRA.</p>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
