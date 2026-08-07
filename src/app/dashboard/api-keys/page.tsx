import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorPrincipal } from "@/server/tenants/emisores";
import { listarApiKeys } from "@/server/tenants/apiKeys";
import { CrearApiKeyForm } from "./CrearApiKeyForm";
import { RevocarApiKeyButton } from "./RevocarApiKeyButton";

export default async function ApiKeysPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const emisor = await obtenerEmisorPrincipal(sesion.tenantId);
  if (!emisor) {
    return <p className="text-sm text-gray-600">No hay un emisor registrado para tu cuenta.</p>;
  }

  const apiKeys = await listarApiKeys(emisor.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">API keys</h1>
        <p className="text-sm text-gray-500">Para integrar sistemas de terceros con la API REST (/api/v1)</p>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <CrearApiKeyForm />
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Nombre</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Prefijo</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Último uso</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Estado</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {apiKeys.map((apiKey) => (
              <tr key={apiKey.id}>
                <td className="px-4 py-2 text-gray-900">{apiKey.nombre}</td>
                <td className="px-4 py-2 font-mono text-xs text-gray-500">{apiKey.prefijo}…</td>
                <td className="px-4 py-2 text-gray-700">
                  {apiKey.ultimoUso ? apiKey.ultimoUso.toISOString() : "nunca"}
                </td>
                <td className="px-4 py-2">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                      apiKey.activa ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {apiKey.activa ? "ACTIVA" : "REVOCADA"}
                  </span>
                </td>
                <td className="px-4 py-2 text-right">{apiKey.activa && <RevocarApiKeyButton id={apiKey.id} />}</td>
              </tr>
            ))}
            {apiKeys.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  Todavía no creaste ninguna API key.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
