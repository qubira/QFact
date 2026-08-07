import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { CambiarPasswordForm } from "./CambiarPasswordForm";

export default async function CuentaPage({
  searchParams,
}: {
  searchParams: Promise<{ forzado?: string }>;
}) {
  const sesion = await obtenerSesionActual();
  if (!sesion) {
    redirect("/login");
  }

  const { forzado } = await searchParams;
  const volver = sesion.rol === "PLATFORM_ADMIN" ? "/admin" : "/dashboard";

  return (
    <div className="min-h-screen bg-gray-50 px-6 py-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Mi cuenta</h1>
            <p className="text-sm text-gray-500">{sesion.email}</p>
          </div>
          {!forzado && (
            <Link href={volver} className="text-sm text-gray-700 hover:text-gray-900">
              Volver al panel
            </Link>
          )}
        </div>

        {forzado && (
          <div className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Tenés que elegir una contraseña nueva antes de continuar (la anterior era temporal).
          </div>
        )}

        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <CambiarPasswordForm />
        </div>
      </div>
    </div>
  );
}
