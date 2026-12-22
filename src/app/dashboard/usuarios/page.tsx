import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { listarUsuariosDeTenant } from "@/server/tenants/usuarios";
import { CampoRol } from "@/components/CampoRol";
import { FormAccion } from "@/components/formulario";
import { TablaUsuarios } from "@/components/TablaUsuarios";
import { Aviso, Campo, Encabezado, Panel } from "@/components/ui";
import { alternarActivoUsuarioAction, crearUsuarioAction, resetearPasswordAction } from "./actions";

export const metadata: Metadata = { title: "Usuarios" };

export default async function UsuariosPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }
  if (sesion.rol !== "TENANT_ADMIN") {
    return (
      <>
        <Encabezado titulo="Usuarios" />
        <Aviso tono="info" titulo="Solo los administradores gestionan usuarios">
          Pide a un administrador de la cuenta los cambios que necesites.
        </Aviso>
      </>
    );
  }

  const usuarios = await listarUsuariosDeTenant(sesion.tenantId);

  return (
    <>
      <Encabezado titulo="Usuarios" descripcion="Las personas que entran al panel de tu cuenta." />
      <Panel titulo="Agregar usuario" descripcion="Recibirás una contraseña temporal para entregarle.">
        <FormAccion
          accion={crearUsuarioAction}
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
      </Panel>
      <Panel sinRelleno>
        <TablaUsuarios
          usuarios={usuarios}
          actualId={sesion.userId}
          resetear={(id) => resetearPasswordAction.bind(null, id)}
          alternar={(id, activo) => alternarActivoUsuarioAction.bind(null, id, activo)}
        />
      </Panel>
    </>
  );
}
