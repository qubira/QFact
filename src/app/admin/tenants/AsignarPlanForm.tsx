"use client";

import { asignarPlanAction } from "./actions";

interface PlanOpcion {
  id: string;
  nombre: string;
}

export function AsignarPlanForm({
  tenantId,
  planes,
  planActualId,
}: {
  tenantId: string;
  planes: PlanOpcion[];
  planActualId: string | null;
}) {
  const accionConId = asignarPlanAction.bind(null, tenantId);

  return (
    <form action={accionConId} className="flex items-center gap-2">
      <select
        name="planId"
        defaultValue={planActualId ?? ""}
        className="rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-900"
      >
        <option value="" disabled>
          Sin plan
        </option>
        {planes.map((plan) => (
          <option key={plan.id} value={plan.id}>
            {plan.nombre}
          </option>
        ))}
      </select>
      <button type="submit" className="text-xs text-gray-500 underline hover:text-gray-900">
        Asignar
      </button>
    </form>
  );
}
