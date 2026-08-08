import Link from "next/link";
import { listarTenantsConDetalle } from "@/server/tenants/tenants";
import { listarPlanes } from "@/server/billing/planes";
import { SuspenderTenantButton } from "./SuspenderTenantButton";
import { AsignarPlanForm } from "./AsignarPlanForm";
import { CrearUsuarioForm } from "./CrearUsuarioForm";
import { ResetPasswordButton } from "./ResetPasswordButton";
import { ToggleUsuarioActivoButton } from "./ToggleUsuarioActivoButton";

export default async function TenantsAdminPage() {
  const [tenants, planes] = await Promise.all([listarTenantsConDetalle(), listarPlanes()]);
  const planesActivos = planes.filter((plan) => plan.activo);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Tenants</h1>
          <p className="text-sm text-gray-500">Estado de cuenta, plan asignado y usuarios de cada tenant</p>
        </div>
        <Link
          href="/admin/tenants/nuevo"
          className="rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white"
        >
          + Nuevo cliente
        </Link>
      </div>

      {tenants.map((tenant) => {
        const suscripcionActiva = tenant.suscripciones[0] ?? null;

        return (
          <section key={tenant.id} className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-gray-900">{tenant.nombreComercial}</p>
                <p className="text-xs text-gray-500">{tenant.emailContacto}</p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                    tenant.estado === "ACTIVO" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                  }`}
                >
                  {tenant.estado}
                </span>
                <Link
                  href={`/admin/tenants/${tenant.id}/nuevo-emisor`}
                  className="text-xs text-gray-500 underline hover:text-gray-900"
                >
                  + Agregar RUC
                </Link>
                <SuspenderTenantButton tenantId={tenant.id} estado={tenant.estado} />
              </div>
            </div>

            <div className="mb-4 flex items-center gap-3 text-sm">
              <span className="w-28 text-gray-700">Plan</span>
              <span className="text-gray-500">{suscripcionActiva?.plan.nombre ?? "Sin plan asignado"}</span>
              <AsignarPlanForm
                tenantId={tenant.id}
                planes={planesActivos.map((plan) => ({ id: plan.id, nombre: plan.nombre }))}
                planActualId={suscripcionActiva?.planId ?? null}
              />
            </div>

            <div className="mb-4 flex items-start gap-3 text-sm">
              <span className="w-28 shrink-0 text-gray-700">Emisores</span>
              <div className="text-gray-500">
                {tenant.emisores.length === 0
                  ? "Sin emisores todavía"
                  : tenant.emisores.map((e) => (
                      <div key={e.id}>
                        {e.ruc} — {e.razonSocial} ({e.ambienteSunat})
                      </div>
                    ))}
              </div>
            </div>

            <div className="border-t border-gray-100 pt-3">
              <p className="mb-2 text-xs font-medium text-gray-500">Usuarios</p>
              <ul className="mb-3 space-y-2 text-sm">
                {tenant.usuarios.map((usuario) => (
                  <li key={usuario.id} className="flex flex-wrap items-center gap-2">
                    <span className="text-gray-900">{usuario.email}</span>
                    <span className="text-xs text-gray-400">{usuario.rol}</span>
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                        usuario.activo ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {usuario.activo ? "ACTIVO" : "INACTIVO"}
                    </span>
                    <ResetPasswordButton userId={usuario.id} tenantId={tenant.id} />
                    <ToggleUsuarioActivoButton userId={usuario.id} tenantId={tenant.id} activo={usuario.activo} />
                  </li>
                ))}
                {tenant.usuarios.length === 0 && <li className="text-xs text-gray-400">Sin usuarios todavía.</li>}
              </ul>
              <CrearUsuarioForm tenantId={tenant.id} />
            </div>
          </section>
        );
      })}

      {tenants.length === 0 && <p className="text-sm text-gray-400">No hay tenants registrados.</p>}
    </div>
  );
}
