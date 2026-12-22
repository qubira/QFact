import type { Metadata } from "next";
import { Layers } from "lucide-react";
import { exigirPlataforma } from "@/lib/auth/plataforma";
import { monto } from "@/lib/formato";
import { listarPlanes } from "@/server/billing/planes";
import { FormAccion } from "@/components/formulario";
import { Campo, Chip, Encabezado, Panel, Tabla, Vacio } from "@/components/ui";
import { alternarPlanActivoAction, crearPlanAction } from "./actions";

export const metadata: Metadata = { title: "Planes" };

export default async function PlanesAdminPage() {
  await exigirPlataforma();
  const planes = await listarPlanes();

  return (
    <>
      <Encabezado titulo="Planes" descripcion="Lo que puedes asignar a cada cliente desde Clientes." />

      <Panel titulo="Crear plan">
        <FormAccion
          accion={crearPlanAction}
          boton="Crear plan"
          enviando="Creando…"
          className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3"
          limpiar
        >
          <Campo etiqueta="Nombre">
            <input name="nombre" required placeholder="Ej. Básico" className="control" />
          </Campo>
          <Campo etiqueta="Comprobantes incluidos al mes">
            <input name="comprobantesIncluidosMes" type="number" min={0} step={1} required className="control" />
          </Campo>
          <Campo etiqueta="Moneda">
            <select name="moneda" defaultValue="PEN" className="control">
              <option value="PEN">Soles (S/)</option>
              <option value="USD">Dólares (US$)</option>
            </select>
          </Campo>
          <Campo etiqueta="Precio mensual">
            <input name="precio" type="number" step="0.01" min={0} required className="control" />
          </Campo>
          <Campo etiqueta="Precio por comprobante extra">
            <input
              name="precioExcedente"
              type="number"
              step="0.01"
              min={0}
              defaultValue={0}
              required
              className="control"
            />
          </Campo>
        </FormAccion>
      </Panel>

      <Panel sinRelleno>
        {planes.length === 0 ? (
          <Vacio icono={<Layers aria-hidden />} titulo="Todavía no hay planes" />
        ) : (
          <Tabla etiqueta="Planes">
            <thead>
              <tr>
                <th>Plan</th>
                <th className="num">Incluye al mes</th>
                <th className="num">Precio</th>
                <th className="num">Comprobante extra</th>
                <th>Estado</th>
                <th>
<span className="sr-only">Acciones</span>
</th>
              </tr>
            </thead>
            <tbody>
              {planes.map((plan) => (
                <tr key={plan.id}>
                  <td className="font-semibold">{plan.nombre}</td>
                  <td className="num">{plan.comprobantesIncluidosMes}</td>
                  <td className="num">{monto(plan.precio, plan.moneda)}</td>
                  <td className="num">{monto(plan.precioExcedente, plan.moneda)}</td>
                  <td>
                    <Chip tono={plan.activo ? "ok" : "neutro"}>{plan.activo ? "Activo" : "Inactivo"}</Chip>
                  </td>
                  <td className="text-right">
                    <FormAccion
                      accion={alternarPlanActivoAction.bind(null, plan.id, !plan.activo)}
                      boton={plan.activo ? "Desactivar" : "Activar"}
                      enviando="Guardando…"
                      claseBoton="btn-sutil btn-chico"
                    />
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
