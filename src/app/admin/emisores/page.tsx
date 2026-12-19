import { listarTodosLosEmisores } from "@/server/tenants/emisores";
import { REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";
import { etiquetaTipoContribuyente } from "@/server/sunat/ruc";
import { HomologacionSelect } from "./HomologacionSelect";
import { AmbienteSunatSelect } from "./AmbienteSunatSelect";

export default async function EmisoresAdminPage() {
  const emisores = await listarTodosLosEmisores();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Emisores</h1>
        <p className="text-sm text-gray-500">Ambiente SUNAT y homologación Beta → Producción por emisor</p>
      </div>

      {emisores.map((emisor) => (
        <section key={emisor.id} className="rounded-lg border border-gray-200 bg-white p-4">
          <div className="mb-3">
            <p className="text-sm font-semibold text-gray-900">
              {emisor.razonSocial} — RUC {emisor.ruc}{" "}
              <span className="ml-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                {REGIMENES_TRIBUTARIOS[emisor.regimenTributario].nombreCorto}
              </span>
            </p>
            <p className="text-xs text-gray-500">
              {emisor.tenant.nombreComercial} · {etiquetaTipoContribuyente(emisor.ruc)}
            </p>
          </div>

          <div className="mb-4 flex items-center gap-3 text-sm">
            <span className="w-36 text-gray-700">Ambiente SUNAT</span>
            <AmbienteSunatSelect emisorId={emisor.id} actual={emisor.ambienteSunat} />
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

          {emisor.eventos.length > 0 && (
            <div className="mt-4 border-t border-gray-100 pt-3">
              <p className="mb-1 text-xs font-medium text-gray-500">Últimos cambios</p>
              <ul className="space-y-0.5 text-xs text-gray-500">
                {emisor.eventos.map((evento) => (
                  <li key={evento.id}>
                    {evento.createdAt.toISOString()} — {evento.tipo} por {evento.actorEmail}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      ))}

      {emisores.length === 0 && <p className="text-sm text-gray-400">No hay emisores registrados.</p>}
    </div>
  );
}
