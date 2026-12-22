import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Store } from "lucide-react";
import { exigirPlataforma } from "@/lib/auth/plataforma";
import { listarTenantsConDetalle } from "@/server/tenants/tenants";
import { listarPlanes } from "@/server/billing/planes";
import { CampoRol } from "@/components/CampoRol";
import { FormAccion } from "@/components/formulario";
import { TablaUsuarios } from "@/components/TablaUsuarios";
import { Campo, Chip, Encabezado, Panel, Vacio } from "@/components/ui";
import {
  alternarActivoUsuarioAction,
  asignarPlanAction,
  cambiarEstadoTenantAction,
  crearUsuarioTenantAction,
  resetearPasswordAction,
} from "./actions";

export const metadata: Metadata = { title: "Clientes" };

export default async function TenantsAdminPage() {
  await exigirPlataforma();
  const [tenants, planes] = await Promise.all([listarTenantsConDetalle(), listarPlanes()]);
  const nuevo = (
    <Link href="/admin/tenants/nuevo" className="btn btn-primario">
      <Plus aria-hidden />
      Nuevo cliente
    </Link>
  );

  return (
    <>
      <Encabezado titulo="Clientes" descripcion="Su plan, sus RUC y las personas que entran al panel." acciones={nuevo} />

      {tenants.map((tenant) => {
        const suscripcion = tenant.suscripciones[0] ?? null;
        const activo = tenant.estado === "ACTIVO";
        // El plan actual sigue en la lista aunque ya no se ofrezca a otros.
        const opciones = planes.filter((p) => p.activo || p.id === suscripcion?.planId);

        return (
          <Panel
            key={tenant.id}
            titulo={
              <span className="flex flex-wrap items-center gap-2">
                {tenant.nombreComercial}
                <Chip tono={activo ? "ok" : "error"}>{activo ? "Activo" : "Suspendido"}</Chip>
              </span>
            }
            descripcion={tenant.emailContacto}
            acciones={
              <>
                <Link href={`/admin/tenants/${tenant.id}/nuevo-emisor`} className="btn btn-secundario btn-chico">
                  <Plus aria-hidden />
                  Agregar RUC
                </Link>
                <FormAccion
                  accion={cambiarEstadoTenantAction.bind(null, tenant.id, activo ? "SUSPENDIDO" : "ACTIVO")}
                  boton={activo ? "Suspender" : "Reactivar"}
                  enviando="Guardando…"
                  claseBoton={activo ? "btn-peligro btn-chico" : "btn-primario btn-chico"}
                  confirmar={
                    activo
                      ? {
                          titulo: `¿Suspender a ${tenant.nombreComercial}?`,
                          mensaje: "No podrá emitir comprobantes hasta que lo reactives. Sí podrá consultar los suyos.",
                          boton: "Suspender",
                          peligro: true,
                        }
                      : undefined
                  }
                />
              </>
            }
            sinRelleno
          >
            <div className="grid gap-6 p-5 sm:grid-cols-2">
              <FormAccion
                key={suscripcion?.id}
                accion={asignarPlanAction.bind(null, tenant.id)}
                boton={suscripcion ? "Cambiar" : "Asignar"}
                enviando="Guardando…"
                claseBoton="btn-secundario"
                className="flex items-end gap-2"
              >
                <Campo etiqueta="Plan" className="flex-1">
                  <select name="planId" defaultValue={suscripcion?.planId ?? ""} required className="control">
                    <option value="" disabled>
                      Sin plan
                    </option>
                    {opciones.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.nombre}
                      </option>
                    ))}
                  </select>
                </Campo>
              </FormAccion>
              <div>
                <p className="etiqueta">RUC</p>
                {tenant.emisores.length === 0 ? (
                  <p className="text-tinta-suave">Sin emisores todavía</p>
                ) : (
                  <ul className="space-y-1.5">
                    {tenant.emisores.map((e) => (
                      <li key={e.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="cifra font-semibold">{e.ruc}</span>
                        {e.razonSocial}
                        <Chip tono={e.ambienteSunat === "PRODUCCION" ? "ok" : "aviso"}>
                          {e.ambienteSunat === "PRODUCCION" ? "Producción" : "Pruebas"}
                        </Chip>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {tenant.usuarios.length > 0 && (
              <div className="border-t border-linea">
                <TablaUsuarios
                  usuarios={tenant.usuarios}
                  resetear={(id) => resetearPasswordAction.bind(null, id, tenant.id)}
                  alternar={(id, valor) => alternarActivoUsuarioAction.bind(null, id, tenant.id, valor)}
                />
              </div>
            )}

            <details className="border-t border-linea px-5 py-4">
              <summary className="enlace w-fit">Agregar usuario</summary>
              <div className="mt-4">
                <FormAccion
                  accion={crearUsuarioTenantAction.bind(null, tenant.id)}
                  boton="Crear usuario"
                  enviando="Creando…"
                  className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
                  limpiar
                >
                  <Campo etiqueta="Email">
                    <input name="email" type="email" required autoComplete="off" className="control" />
                  </Campo>
                  <CampoRol />
                </FormAccion>
              </div>
            </details>
          </Panel>
        );
      })}

      {tenants.length === 0 && (
        <Panel sinRelleno>
          <Vacio icono={<Store aria-hidden />} titulo="Todavía no hay clientes" accion={nuevo} />
        </Panel>
      )}
    </>
  );
}
