import { redirect } from "next/navigation";
import { TipoComprobante } from "@/generated/prisma/client";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { listarComprobantesReferenciables } from "@/server/comprobantes/listar";
import { listarSeries } from "@/server/tenants/emisores";
import { NuevoComprobanteForm } from "./NuevoComprobanteForm";

export default async function NuevoComprobantePage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string; ref?: string }>;
}) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return <p className="text-sm text-gray-600">No hay un emisor registrado para tu cuenta.</p>;
  }

  const [referenciables, series, params] = await Promise.all([
    listarComprobantesReferenciables(emisor.id),
    listarSeries(emisor.id),
    searchParams,
  ]);

  const seriesActivas = series
    .filter((s) => s.activo && s.tipoComprobante !== TipoComprobante.GUIA_REMISION_REMITENTE)
    .map((s) => ({
      tipoComprobante: s.tipoComprobante as "FACTURA" | "BOLETA" | "NOTA_CREDITO" | "NOTA_DEBITO",
      serie: s.serie,
    }));

  const tipoInicial =
    params.tipo === "FACTURA" ||
    params.tipo === "BOLETA" ||
    params.tipo === "NOTA_CREDITO" ||
    params.tipo === "NOTA_DEBITO"
      ? params.tipo
      : undefined;

  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-lg font-semibold text-gray-900">Nuevo comprobante</h1>
      <NuevoComprobanteForm
        regimenTributario={emisor.regimenTributario}
        seriesActivas={seriesActivas}
        tipoInicial={tipoInicial}
        documentoReferenciaInicialId={params.ref}
        comprobantesReferenciables={referenciables.map((comprobante) => ({
          id: comprobante.id,
          serie: comprobante.serie,
          clienteTipoDoc: comprobante.clienteTipoDoc,
          clienteNumDoc: comprobante.clienteNumDoc,
          clienteRazonSocial: comprobante.clienteRazonSocial,
          etiqueta: `${comprobante.serie}-${comprobante.correlativo} — ${comprobante.clienteRazonSocial} (${comprobante.moneda} ${comprobante.total.toFixed(2)})`,
        }))}
      />
    </div>
  );
}
