import type { RolUsuario } from "@/generated/prisma/enums";
import type { AccionFormulario } from "@/lib/estadoAccion";
import { NOMBRE_ROL } from "@/lib/etiquetas";
import { FormAccion } from "./formulario";
import { Chip, Tabla } from "./ui";

export function TablaUsuarios({
  usuarios,
  actualId,
  resetear,
  alternar,
}: {
  usuarios: { id: string; email: string; rol: RolUsuario; activo: boolean; debeCambiarPassword: boolean }[];
  actualId?: string;
  resetear: (id: string) => AccionFormulario;
  alternar: (id: string, activo: boolean) => AccionFormulario;
}) {
  return (
    <Tabla etiqueta="Usuarios">
      <thead>
        <tr>
          <th>Email</th>
          <th>Rol</th>
          <th>Estado</th>
          <th>
<span className="sr-only">Acciones</span>
</th>
        </tr>
      </thead>
      <tbody>
        {usuarios.map((usuario) => (
          <tr key={usuario.id}>
            <td className="font-medium">
              {usuario.email}
              {usuario.id === actualId && <span className="font-normal text-tinta-suave"> (tú)</span>}
            </td>
            <td className="whitespace-nowrap">{NOMBRE_ROL[usuario.rol]}</td>
            <td>
              <Chip tono={!usuario.activo ? "neutro" : usuario.debeCambiarPassword ? "info" : "ok"}>
                {!usuario.activo ? "Inactivo" : usuario.debeCambiarPassword ? "Contraseña temporal" : "Activo"}
              </Chip>
            </td>
            <td>
              {usuario.id !== actualId && (
                <div className="flex flex-wrap justify-end gap-1">
                  <FormAccion
                    accion={resetear(usuario.id)}
                    boton="Restablecer contraseña"
                    enviando="Generando…"
                    claseBoton="btn-sutil btn-chico"
                    confirmar={{
                      titulo: "¿Restablecer la contraseña?",
                      mensaje: `La contraseña actual de ${usuario.email} dejará de funcionar y tendrás que entregarle la nueva.`,
                      boton: "Restablecer",
                    }}
                  />
                  <FormAccion
                    accion={alternar(usuario.id, !usuario.activo)}
                    boton={usuario.activo ? "Desactivar" : "Activar"}
                    enviando="Guardando…"
                    claseBoton={usuario.activo ? "btn-peligro btn-chico" : "btn-secundario btn-chico"}
                  />
                </div>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </Tabla>
  );
}
