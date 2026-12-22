import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { puedeEscribir } from "@/lib/auth/permisos";
import { formatearFechaPeru } from "@/lib/fechaPeru";
import { monto } from "@/lib/formato";
import { listarComprobantesReferenciables } from "@/server/comprobantes/listar";
import { Aviso, Encabezado, SinEmisor } from "@/components/ui";
import { NuevaGuiaRemisionForm } from "./NuevaGuiaRemisionForm";

export const metadata: Metadata = { title: "Nueva guía de remisión" };

export default async function NuevaGuiaRemisionPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }
  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) return <SinEmisor />;

  const editable = puedeEscribir(sesion.rol);
  const referenciables = editable ? await listarComprobantesReferenciables(emisor.id) : [];

  return (
    <>
      <Encabezado
        titulo="Nueva guía de remisión"
        volver={{ href: "/dashboard/guias-remision", texto: "Guías de remisión" }}
      />
      {editable ? (
        <NuevaGuiaRemisionForm
          hoy={formatearFechaPeru(new Date())}
          partida={{ ubigeo: emisor.ubigeo, direccion: emisor.direccion }}
          comprobantes={referenciables.map((c) => ({
            id: c.id,
            clienteTipoDoc: c.clienteTipoDoc,
            clienteNumDoc: c.clienteNumDoc,
            clienteRazonSocial: c.clienteRazonSocial,
            etiqueta: `${c.serie}-${c.correlativo} · ${c.clienteRazonSocial} · ${monto(c.total, c.moneda)}`,
          }))}
        />
      ) : (
        <Aviso tono="info" titulo="Tu usuario es de solo lectura">
          Pide a un administrador de la cuenta que te cambie el rol para poder emitir.
        </Aviso>
      )}
    </>
  );
}
