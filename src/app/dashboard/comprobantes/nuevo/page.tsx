import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { listarComprobantesReferenciables } from "@/server/comprobantes/listar";
import { NuevoComprobanteForm } from "./NuevoComprobanteForm";

export default async function NuevoComprobantePage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  const referenciables = emisor ? await listarComprobantesReferenciables(emisor.id) : [];

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-lg font-semibold text-gray-900">Nuevo comprobante</h1>
      <NuevoComprobanteForm
        comprobantesReferenciables={referenciables.map((comprobante) => ({
          id: comprobante.id,
          etiqueta: `${comprobante.serie}-${comprobante.correlativo} — ${comprobante.clienteRazonSocial} (${comprobante.moneda} ${comprobante.total.toFixed(2)})`,
        }))}
      />
    </div>
  );
}
