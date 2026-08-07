import { listarTodosLosEmisores } from "@/server/tenants/emisores";
import { HomologacionSelect } from "./HomologacionSelect";

export default async function EmisoresAdminPage() {
  const emisores = await listarTodosLosEmisores();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Emisores</h1>
        <p className="text-sm text-gray-500">Homologación Beta → Producción por emisor y tipo de comprobante</p>
      </div>

      {emisores.map((emisor) => (
        <section key={emisor.id} className="rounded-lg border border-gray-200 bg-white p-4">
          <div className="mb-3">
            <p className="text-sm font-semibold text-gray-900">
              {emisor.razonSocial} — RUC {emisor.ruc}
            </p>
            <p className="text-xs text-gray-500">
              {emisor.tenant.nombreComercial} · Ambiente {emisor.ambienteSunat}
            </p>
          </div>
          <div className="space-y-2">
            {emisor.homologaciones.map((homologacion) => (
              <div key={homologacion.id} className="flex items-center gap-3 text-sm">
                <span className="w-36 text-gray-700">{homologacion.tipoComprobante}</span>
                <HomologacionSelect
                  emisorId={emisor.id}
                  tipoComprobante={homologacion.tipoComprobante}
                  estadoActual={homologacion.estado}
                />
              </div>
            ))}
          </div>
        </section>
      ))}

      {emisores.length === 0 && <p className="text-sm text-gray-400">No hay emisores registrados.</p>}
    </div>
  );
}
