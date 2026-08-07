import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { logoutAction } from "@/app/login/actions";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const sesion = await obtenerSesionActual();
  if (!sesion) {
    redirect("/login");
  }

  if (sesion.rol !== "PLATFORM_ADMIN") {
    return (
      <div className="p-8 text-sm text-gray-600">
        No autorizado — esta sección es solo para usuarios de plataforma.{" "}
        <Link href="/dashboard" className="underline">
          Volver al panel
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-sm font-semibold text-gray-900">QubiraFact — Plataforma</p>
            <p className="text-xs text-gray-500">{sesion.email}</p>
          </div>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/admin/facturacion" className="text-gray-700 hover:text-gray-900">
              Facturación
            </Link>
            <Link href="/admin/emisores" className="text-gray-700 hover:text-gray-900">
              Emisores
            </Link>
            <Link href="/admin/planes" className="text-gray-700 hover:text-gray-900">
              Planes
            </Link>
            <Link href="/admin/tenants" className="text-gray-700 hover:text-gray-900">
              Tenants
            </Link>
            <Link href="/admin/comprobantes" className="text-gray-700 hover:text-gray-900">
              Comprobantes
            </Link>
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
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </div>
  );
}
