import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { prisma } from "@/server/db/client";
import { logoutAction } from "@/app/login/actions";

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

  const tenant = await prisma.tenant.findUnique({ where: { id: sesion.tenantId } });

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-sm font-semibold text-gray-900">{tenant?.nombreComercial ?? "QubiraFact"}</p>
            <p className="text-xs text-gray-500">{sesion.email}</p>
          </div>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/dashboard" className="text-gray-700 hover:text-gray-900">
              Comprobantes
            </Link>
            <Link href="/dashboard/comprobantes/nuevo" className="text-gray-700 hover:text-gray-900">
              Nuevo comprobante
            </Link>
            <Link href="/dashboard/emisor" className="text-gray-700 hover:text-gray-900">
              Emisor
            </Link>
            <Link href="/dashboard/api-keys" className="text-gray-700 hover:text-gray-900">
              API keys
            </Link>
            <form action={logoutAction}>
              <button type="submit" className="text-gray-500 hover:text-gray-900">
                Salir
              </button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </div>
  );
}
