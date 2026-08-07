import { anioMesPeru } from "@/lib/fechaPeru";
import { calcularFacturacionTodosLosTenants } from "@/server/billing/calcularFacturacion";
import { MarcarFacturadoButton } from "./MarcarFacturadoButton";

export default async function FacturacionPage({
  searchParams,
}: {
  searchParams: Promise<{ anio?: string; mes?: string }>;
}) {
  const { anio: anioParam, mes: mesParam } = await searchParams;
  const actual = anioMesPeru(new Date());
  const anio = Number(anioParam ?? actual.anio);
  const mes = Number(mesParam ?? actual.mes);

  const reporte = await calcularFacturacionTodosLosTenants(anio, mes);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">
            Facturación {mes}/{anio}
          </h1>
          <p className="text-sm text-gray-500">Uso de cada tenant contra su plan contratado</p>
        </div>
        <form className="flex items-center gap-2 text-sm" method="GET">
          <input
            type="number"
            name="anio"
            defaultValue={anio}
            className="w-20 rounded-md border border-gray-300 px-2 py-1 text-gray-900"
          />
          <input
            type="number"
            name="mes"
            defaultValue={mes}
            min={1}
            max={12}
            className="w-16 rounded-md border border-gray-300 px-2 py-1 text-gray-900"
          />
          <button type="submit" className="rounded-md border border-gray-300 px-3 py-1.5 text-gray-700 hover:bg-gray-50">
            Ver
          </button>
        </form>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Cliente</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Plan</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Emitidos</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Excedente</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Total</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Estado</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {reporte.map((item) => (
              <tr key={item.tenantId}>
                <td className="px-4 py-2 text-gray-900">{item.nombreComercial}</td>
                <td className="px-4 py-2 text-gray-700">{item.plan?.nombre ?? "—"}</td>
                <td className="px-4 py-2 text-right text-gray-700">{item.comprobantesEmitidos}</td>
                <td className="px-4 py-2 text-right text-gray-700">{item.excedente}</td>
                <td className="px-4 py-2 text-right font-medium text-gray-900">
                  {item.plan?.moneda ?? "PEN"} {item.montoTotal}
                </td>
                <td className="px-4 py-2">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                      item.estadoFacturacion === "FACTURADO"
                        ? "bg-green-100 text-green-700"
                        : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {item.estadoFacturacion}
                  </span>
                </td>
                <td className="px-4 py-2 text-right">
                  {item.estadoFacturacion === "PENDIENTE" && item.comprobantesEmitidos > 0 && (
                    <MarcarFacturadoButton tenantId={item.tenantId} anio={anio} mes={mes} />
                  )}
                </td>
              </tr>
            ))}
            {reporte.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                  Sin tenants activos.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
