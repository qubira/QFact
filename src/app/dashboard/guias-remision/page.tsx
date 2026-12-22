import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Truck } from "lucide-react";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { puedeEscribir } from "@/lib/auth/permisos";
import { documentoIdentidad } from "@/lib/etiquetas";
import { fecha } from "@/lib/formato";
import { listarGuiasRemision } from "@/server/guiasRemision/listar";
import { tieneCredencialApiGre } from "@/server/tenants/emisores";
import { Aviso, Encabezado, EstadoChip, Panel, SinEmisor, Tabla, Vacio } from "@/components/ui";

export const metadata: Metadata = { title: "Guías de remisión" };

export default async function GuiasRemisionPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }
  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) return <SinEmisor />;

  const [guias, tieneApi] = await Promise.all([listarGuiasRemision(emisor.id), tieneCredencialApiGre(emisor.id)]);
  const nueva = puedeEscribir(sesion.rol) && (
    <Link href="/dashboard/guias-remision/nueva" className="btn btn-primario">
      <Plus aria-hidden />
      Nueva guía
    </Link>
  );

  return (
    <>
      <Encabezado
        titulo="Guías de remisión"
        descripcion="Sustentan el traslado de tus bienes. Se muestran las 50 más recientes."
        acciones={guias.length > 0 && nueva}
      />
      {!tieneApi && (
        <Aviso
          tono="aviso"
          titulo="Falta la API de guías de SUNAT"
          accion={
            <Link href="/dashboard/emisor#api-guias" className="btn btn-secundario btn-chico">
              Configurar
            </Link>
          }
        >
          Las guías usan credenciales distintas a la clave SOL. Sin ellas no se pueden enviar.
        </Aviso>
      )}
      <Panel sinRelleno>
        {guias.length === 0 ? (
          <Vacio icono={<Truck aria-hidden />} titulo="Todavía no emites guías" accion={nueva}>
            Crea una antes de que la mercadería salga de tu local.
          </Vacio>
        ) : (
          <Tabla etiqueta="Guías de remisión">
            <thead>
              <tr>
                <th>Número</th>
                <th>Destinatario</th>
                <th>Llegada</th>
                <th>Traslado</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {guias.map((guia) => (
                <tr key={guia.id}>
                  <td className="whitespace-nowrap">
                    <Link href={`/dashboard/guias-remision/${guia.id}`} className="enlace cifra">
                      {guia.serie}-{guia.correlativo}
                    </Link>
                  </td>
                  <td className="min-w-44">
                    {guia.destinatarioRazonSocial}
                    <span className="cifra block text-xs text-tinta-suave">
                      {documentoIdentidad(guia.destinatarioTipoDoc, guia.destinatarioNumDoc)}
                    </span>
                  </td>
                  <td className="min-w-44">{guia.llegadaDireccion}</td>
                  <td className="cifra whitespace-nowrap">{fecha(guia.fechaInicioTraslado)}</td>
                  <td>
                    <EstadoChip estado={guia.estado} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        )}
      </Panel>
    </>
  );
}
