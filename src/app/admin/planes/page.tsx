import { listarPlanes } from "@/server/billing/planes";
import { CrearPlanForm } from "./CrearPlanForm";
import { TogglePlanActivoButton } from "./TogglePlanActivoButton";

export default async function PlanesAdminPage() {
  const planes = await listarPlanes();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Planes</h1>
        <p className="text-sm text-gray-500">Planes que se pueden asignar a un tenant en /admin/tenants</p>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <CrearPlanForm />
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Nombre</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Incluidos/mes</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Precio</th>
              <th className="px-4 py-2 text-right font-medium text-gray-500">Excedente</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Estado</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {planes.map((plan) => (
              <tr key={plan.id}>
                <td className="px-4 py-2 text-gray-900">{plan.nombre}</td>
                <td className="px-4 py-2 text-right text-gray-700">{plan.comprobantesIncluidosMes}</td>
                <td className="px-4 py-2 text-right text-gray-700">
                  {plan.moneda} {plan.precio.toFixed(2)}
                </td>
                <td className="px-4 py-2 text-right text-gray-700">
                  {plan.moneda} {plan.precioExcedente.toFixed(2)}
                </td>
                <td className="px-4 py-2">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                      plan.activo ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {plan.activo ? "ACTIVO" : "INACTIVO"}
                  </span>
                </td>
                <td className="px-4 py-2 text-right">
                  <TogglePlanActivoButton id={plan.id} activo={plan.activo} />
                </td>
              </tr>
            ))}
            {planes.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  Todavía no hay planes creados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
