import { Campo } from "./ui";

export function CampoRol() {
  return (
    <Campo etiqueta="Rol">
      <select name="rol" defaultValue="OPERADOR" className="control">
        <option value="TENANT_ADMIN">Administrador: todo, y gestiona usuarios</option>
        <option value="OPERADOR">Operador: emite y configura</option>
        <option value="LECTURA">Solo lectura: consulta y descarga</option>
      </select>
    </Campo>
  );
}
