import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { listarComprobantesReferenciables } from "@/server/comprobantes/listar";
import { NuevaGuiaRemisionForm } from "./NuevaGuiaRemisionForm";

export default async function NuevaGuiaRemisionPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  const referenciables = emisor ? await listarComprobantesReferenciables(emisor.id) : [];

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-lg font-semibold text-gray-900">Nueva Guía de Remisión</h1>
      <NuevaGuiaRemisionForm
        comprobantesReferenciables={referenciables.map((c) => ({
          id: c.id,
          etiqueta: `${c.serie}-${c.correlativo} — ${c.clienteRazonSocial} (${c.moneda} ${c.total.toFixed(2)})`,
        }))}
      />
    </div>
  );
}
