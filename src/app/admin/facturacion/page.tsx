import type { Metadata } from "next";
import { ChartColumn } from "lucide-react";
import { exigirPlataforma } from "@/lib/auth/plataforma";
import { MESES } from "@/lib/etiquetas";
import { anioMesPeru } from "@/lib/fechaPeru";
import { monto } from "@/lib/formato";
import { leerPeriodo } from "@/lib/periodo";
import { calcularFacturacionTodosLosTenants } from "@/server/billing/calcularFacturacion";
import { FormAccion } from "@/components/formulario";
import { SelectorPeriodo } from "@/components/SelectorPeriodo";
import { Chip, Encabezado, Panel, Tabla, Vacio } from "@/components/ui";
import { marcarFacturadoAction } from "./actions";

export const metadata: Metadata = { title: "Facturación" };

export default async function FacturacionPage({
  searchParams,
}: {
  searchParams: Promise<{ anio?: string; mes?: string }>;
}) {
  await exigirPlataforma();
  const actual = anioMesPeru(new Date());
  const { anio, mes } = leerPeriodo(await searchParams, actual);
  const reporte = await calcularFacturacionTodosLosTenants(anio, mes);

  return (
    <>
      <Encabezado
        titulo="Facturación"
        descripcion={`Lo que QUBIRA cobra a cada cliente activo por ${MESES[mes - 1].toLowerCase()} de ${anio}: plan más excedente.`}
      />
      <SelectorPeriodo anio={anio} mes={mes} anioActual={actual.anio} />

      <Panel sinRelleno>
        {reporte.length === 0 ? (
          <Vacio icono={<ChartColumn aria-hidden />} titulo="No hay clientes activos" />
        ) : (
          <Tabla etiqueta="Facturación por cliente">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Plan</th>
                <th className="num">Emitidos</th>
                <th className="num">Excedente</th>
                <th className="num">A cobrar</th>
                <th>Estado</th>
                <th>
<span className="sr-only">Acciones</span>
</th>
              </tr>
            </thead>
            <tbody>
              {reporte.map((item) => (
                <tr key={item.tenantId}>
                  <td className="font-semibold">{item.nombreComercial}</td>
                  <td>{item.plan?.nombre ?? <span className="text-tinta-suave">Sin plan</span>}</td>
                  <td className="num">
                    {item.comprobantesEmitidos}
                    {item.plan && <span className="text-tinta-suave"> de {item.plan.comprobantesIncluidosMes}</span>}
                  </td>
                  <td className="num">{item.excedente}</td>
                  <td className="num font-semibold">{monto(item.montoTotal, item.plan?.moneda)}</td>
                  <td>
                    <Chip tono={item.estadoFacturacion === "FACTURADO" ? "ok" : "neutro"}>
                      {item.estadoFacturacion === "FACTURADO" ? "Facturado" : "Pendiente"}
                    </Chip>
                  </td>
                  <td className="text-right">
                    {item.estadoFacturacion === "PENDIENTE" && item.comprobantesEmitidos > 0 && (
                      <FormAccion
                        accion={marcarFacturadoAction.bind(null, item.tenantId, anio, mes)}
                        boton="Marcar facturado"
                        enviando="Guardando…"
                        claseBoton="btn-secundario btn-chico"
                      />
                    )}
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
