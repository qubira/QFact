import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TipoComprobante } from "@/generated/prisma/enums";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { puedeEscribir } from "@/lib/auth/permisos";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { monto } from "@/lib/formato";
import { listarComprobantesReferenciables } from "@/server/comprobantes/listar";
import { listarSeries } from "@/server/tenants/emisores";
import { Aviso, Encabezado, SinEmisor } from "@/components/ui";
import { NuevoComprobanteForm, type TipoComprobanteForm } from "./NuevoComprobanteForm";

export const metadata: Metadata = { title: "Emitir comprobante" };

const TIPOS: TipoComprobanteForm[] = ["FACTURA", "BOLETA", "NOTA_CREDITO", "NOTA_DEBITO"];
const UN_DIA = 24 * 60 * 60 * 1000;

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
  if (!emisor) return <SinEmisor />;

  const volver = { href: "/dashboard/comprobantes", texto: "Comprobantes" };
  if (!puedeEscribir(sesion.rol)) {
    return (
      <>
        <Encabezado titulo="Emitir comprobante" volver={volver} />
        <Aviso tono="info" titulo="Tu usuario es de solo lectura">
          Pide a un administrador de la cuenta que te cambie el rol para poder emitir.
        </Aviso>
      </>
    );
  }

  const params = await searchParams;
  const [referenciables, series] = await Promise.all([
    listarComprobantesReferenciables(emisor.id, params.ref),
    listarSeries(emisor.id),
  ]);
  // eslint-disable-next-line react-hooks/purity -- Server Component: se evalúa una vez por petición.
  const manana = formatearFechaPeru(new Date(Date.now() + UN_DIA));

  return (
    <>
      <Encabezado titulo="Emitir comprobante" volver={volver} />
      <NuevoComprobanteForm
        regimenTributario={emisor.regimenTributario}
        enPruebas={emisor.ambienteSunat === "BETA"}
        manana={manana}
        seriesActivas={series
          .filter((s) => s.activo && s.tipoComprobante !== TipoComprobante.GUIA_REMISION_REMITENTE)
          .map((s) => ({ tipoComprobante: s.tipoComprobante as TipoComprobanteForm, serie: s.serie }))}
        tipoInicial={TIPOS.find((t) => t === params.tipo)}
        documentoReferenciaInicialId={params.ref}
        comprobantesReferenciables={referenciables.map((c) => ({
          id: c.id,
          serie: c.serie,
          moneda: c.moneda,
          clienteTipoDoc: c.clienteTipoDoc,
          clienteNumDoc: c.clienteNumDoc,
          clienteRazonSocial: c.clienteRazonSocial,
          etiqueta: `${c.serie}-${c.correlativo} · ${c.clienteRazonSocial} · ${monto(c.total, c.moneda)}`,
        }))}
      />
    </>
  );
}
