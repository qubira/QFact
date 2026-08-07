import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { listarUsuariosDeTenant } from "@/server/tenants/usuarios";
import { CrearUsuarioForm } from "./CrearUsuarioForm";
import { ResetPasswordButton } from "./ResetPasswordButton";
import { ToggleUsuarioActivoButton } from "./ToggleUsuarioActivoButton";

export default async function UsuariosPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }
  if (sesion.rol !== "TENANT_ADMIN") {
    return (
      <p className="text-sm text-gray-600">
        Solo un usuario con rol TENANT_ADMIN puede gestionar los usuarios de la cuenta.
      </p>
    );
  }

  const usuarios = await listarUsuariosDeTenant(sesion.tenantId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Usuarios</h1>
        <p className="text-sm text-gray-500">Gestiona quién puede acceder al panel de tu cuenta</p>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <CrearUsuarioForm />
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Email</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Rol</th>
              <th className="px-4 py-2 text-left font-medium text-gray-500">Estado</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {usuarios.map((usuario) => (
              <tr key={usuario.id}>
                <td className="px-4 py-2 text-gray-900">{usuario.email}</td>
                <td className="px-4 py-2 text-gray-700">{usuario.rol}</td>
                <td className="px-4 py-2">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                      usuario.activo ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {usuario.activo ? "ACTIVO" : "INACTIVO"}
                  </span>
                </td>
                <td className="flex items-center gap-3 px-4 py-2">
                  <ResetPasswordButton userId={usuario.id} />
                  <ToggleUsuarioActivoButton userId={usuario.id} activo={usuario.activo} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
