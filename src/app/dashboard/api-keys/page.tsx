import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { puedeEscribir } from "@/lib/auth/permisos";
import { fechaHora } from "@/lib/formato";
import { listarApiKeys } from "@/server/tenants/apiKeys";
import { FormAccion } from "@/components/formulario";
import { Campo, Chip, Encabezado, Panel, SinEmisor, Tabla, Vacio } from "@/components/ui";
import { crearApiKeyAction, revocarApiKeyAction } from "./actions";

export const metadata: Metadata = { title: "API keys" };

export default async function ApiKeysPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }
  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) return <SinEmisor />;

  const apiKeys = await listarApiKeys(emisor.id);
  const editable = puedeEscribir(sesion.rol);

  return (
    <>
      <Encabezado
        titulo="API keys"
        descripcion={
          <>
            Conectan tu tienda, ERP o caja con QubiraFact por la API REST en{" "}
            <code className="font-mono text-[0.8125rem]">/api/v1</code>. Cada clave emite a nombre de{" "}
            {emisor.razonSocial}.
          </>
        }
      />

      {editable && (
        <Panel titulo="Crear una clave">
          <FormAccion
            accion={crearApiKeyAction}
            boton="Crear API key"
            enviando="Creando…"
            className="flex flex-wrap items-end gap-3"
            limpiar
          >
            <Campo etiqueta="Nombre" className="flex-1 basis-60">
              <input name="nombre" required maxLength={80} placeholder="Ej. Tienda web" className="control" />
            </Campo>
          </FormAccion>
        </Panel>
      )}

      <Panel sinRelleno>
        {apiKeys.length === 0 ? (
          <Vacio icono={<KeyRound aria-hidden />} titulo="No hay API keys">
            Crea una por cada sistema que conectes; así puedes revocarla sin afectar a los demás.
          </Vacio>
        ) : (
          <Tabla etiqueta="API keys">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Clave</th>
                <th>Último uso</th>
                <th>Estado</th>
                {editable && <th>
<span className="sr-only">Acciones</span>
</th>}
              </tr>
            </thead>
            <tbody>
              {apiKeys.map((apiKey) => (
                <tr key={apiKey.id}>
                  <td className="font-semibold">{apiKey.nombre}</td>
                  <td className="font-mono text-[0.8125rem] text-tinta-suave">{apiKey.prefijo}…</td>
                  <td className="cifra whitespace-nowrap">
                    {apiKey.ultimoUso ? fechaHora(apiKey.ultimoUso) : "Nunca"}
                  </td>
                  <td>
                    <Chip tono={apiKey.activa ? "ok" : "neutro"}>{apiKey.activa ? "Activa" : "Revocada"}</Chip>
                  </td>
                  {editable && (
                    <td className="text-right">
                      {apiKey.activa && (
                        <FormAccion
                          accion={revocarApiKeyAction.bind(null, apiKey.id)}
                          boton="Revocar"
                          enviando="Revocando…"
                          claseBoton="btn-peligro btn-chico"
                          confirmar={{
                            titulo: `¿Revocar ${apiKey.nombre}?`,
                            mensaje: "El sistema que la usa dejará de emitir de inmediato. No se puede reactivar.",
                            boton: "Revocar",
                            peligro: true,
                          }}
                        />
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </Tabla>
        )}
      </Panel>
    </>
  );
}
