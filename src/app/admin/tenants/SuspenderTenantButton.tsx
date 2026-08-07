"use client";

import { cambiarEstadoTenantAction } from "./actions";

export function SuspenderTenantButton({ tenantId, estado }: { tenantId: string; estado: "ACTIVO" | "SUSPENDIDO" }) {
  const siguiente = estado === "ACTIVO" ? "SUSPENDIDO" : "ACTIVO";
  const accionConDatos = cambiarEstadoTenantAction.bind(null, tenantId, siguiente);

  return (
    <form
      action={accionConDatos}
      onSubmit={(e) => {
        if (
          siguiente === "SUSPENDIDO" &&
          !window.confirm("¿Suspender este tenant? No va a poder emitir comprobantes nuevos hasta reactivarlo.")
        ) {
          e.preventDefault();
        }
      }}
    >
      <button
        type="submit"
        className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
          estado === "ACTIVO"
            ? "border-red-300 bg-red-50 text-red-800 hover:bg-red-100"
            : "border-green-300 bg-green-50 text-green-800 hover:bg-green-100"
        }`}
      >
        {estado === "ACTIVO" ? "Suspender" : "Reactivar"}
      </button>
    </form>
  );
}
