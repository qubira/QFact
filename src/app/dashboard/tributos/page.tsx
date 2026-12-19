import Link from "next/link";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { anioMesPeru, formatearFechaPeru } from "@/lib/fechaPeru";
import { obtenerReporteTributarioMensual } from "@/server/tributos/reporteMensual";
import { LISTA_REGIMENES, REGIMENES_TRIBUTARIOS, UIT_2026 } from "@/server/sunat/regimenes";
import { etiquetaTipoContribuyente } from "@/server/sunat/ruc";

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export default async function TributosPage({
  searchParams,
}: {
  searchParams: Promise<{ anio?: string; mes?: string }>;
}) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return <p className="text-sm text-gray-600">No hay un emisor registrado para tu cuenta.</p>;
  }

  const params = await searchParams;
  const hoy = anioMesPeru(new Date());
  const anio = Number(params.anio) || hoy.anio;
  const mes = Math.min(Math.max(Number(params.mes) || hoy.mes, 1), 12);

  const reporte = await obtenerReporteTributarioMensual(emisor.id, anio, mes);
  const infoRegimen = REGIMENES_TRIBUTARIOS[reporte.emisor.regimenTributario];

  const aniosDisponibles = [hoy.anio - 1, hoy.anio, hoy.anio + 1];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Tributos y Registro de Ventas</h1>
          <p className="text-sm text-gray-500">
            {emisor.razonSocial} · RUC {emisor.ruc} ({etiquetaTipoContribuyente(emisor.ruc)})
          </p>
          <p className="mt-1 text-xs text-gray-600">
            Régimen activo: <span className="font-semibold text-gray-900">{infoRegimen.nombre}</span> ·{" "}
            <Link href="/dashboard/emisor" className="underline hover:text-gray-900">
              Cambiar régimen o datos fiscales
            </Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form method="GET" className="flex items-center gap-2">
            <select
              name="mes"
              defaultValue={mes}
              className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
            >
              {MESES.map((nombre, idx) => (
                <option key={nombre} value={idx + 1}>
                  {nombre}
                </option>
              ))}
            </select>
            <select
              name="anio"
              defaultValue={anio}
              className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900"
            >
              {aniosDisponibles.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Consultar
            </button>
          </form>

          <a
            href={`/dashboard/tributos/export?anio=${anio}&mes=${mes}`}
            className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800"
          >
            Exportar CSV (SIRE)
          </a>
        </div>
      </div>

      {/* Alertas tributarias */}
      {reporte.tributos.alertas.length > 0 && (
        <div className="space-y-2">
          {reporte.tributos.alertas.map((alerta, idx) => {
            const estilo =
              alerta.nivel === "danger"
                ? "border-red-300 bg-red-50 text-red-900"
                : alerta.nivel === "warning"
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : "border-blue-200 bg-blue-50 text-blue-900";
            return (
              <div key={idx} className={`rounded-md border px-4 py-3 text-sm ${estilo}`}>
                {alerta.mensaje}
              </div>
            );
          })}
        </div>
      )}

      {/* Tarjetas de resumen tributario */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs font-medium text-gray-500">Ingresos netos del mes (PEN)</p>
          <p className="mt-1 text-xl font-semibold text-gray-900">
            S/ {reporte.resumenPen.ingresosNetosMes.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Total facturado: S/ {reporte.resumenPen.totalBrutoMes.toFixed(2)}
          </p>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs font-medium text-gray-500">
            {reporte.emisor.regimenTributario === "NRUS" ? "IGV (Nuevo RUS)" : "IGV Débito Fiscal (18%)"}
          </p>
          <p className="mt-1 text-xl font-semibold text-gray-900">
            S/ {reporte.tributos.igvDebitoFiscal.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {reporte.emisor.regimenTributario === "NRUS"
              ? "Incluido en cuota única mensual"
              : "Antes de restar IGV de compras"}
          </p>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs font-medium text-gray-500">{reporte.tributos.etiquetaRenta}</p>
          <p className="mt-1 text-xl font-semibold text-gray-900">
            S/ {(reporte.tributos.cuotaNrus ?? reporte.tributos.impuestoRentaMensual).toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {reporte.emisor.regimenTributario === "NRUS"
              ? `Categoría sugerida: ${reporte.tributos.categoriaNrusSugerida}`
              : infoRegimen.requiereDeclaracionAnual
                ? "Sujeto a regularización en DJ Anual"
                : "Pago definitivo mensual"}
          </p>
        </div>

        <div className="rounded-lg border border-gray-900 bg-gray-900 p-4 text-white">
          <p className="text-xs font-medium text-gray-300">Total tributos estimados ({MESES[mes - 1]})</p>
          <p className="mt-1 text-xl font-semibold">S/ {reporte.tributos.totalTributosEstimados.toFixed(2)}</p>
          <p className="mt-1 text-xs text-gray-300">
            Acumulado {anio}: S/ {reporte.resumenPen.ingresosAcumuladosAnio.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Barras de progreso de topes del régimen */}
      {(reporte.tributos.porcentajeTopeMensual !== null || reporte.tributos.porcentajeTopeAnual !== null) && (
        <section className="rounded-lg border border-gray-200 bg-white p-4 space-y-3">
          <h2 className="text-sm font-semibold text-gray-900">Control de topes — {infoRegimen.nombreCorto}</h2>

          {reporte.tributos.porcentajeTopeMensual !== null && infoRegimen.topeMensualSoles && (
            <div>
              <div className="flex justify-between text-xs text-gray-600">
                <span>Tope mensual (S/ {infoRegimen.topeMensualSoles.toLocaleString("es-PE")})</span>
                <span>
                  S/ {reporte.resumenPen.totalBrutoMes.toFixed(2)} ({reporte.tributos.porcentajeTopeMensual}%)
                </span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-gray-100">
                <div
                  className={`h-full ${reporte.tributos.porcentajeTopeMensual >= 90 ? "bg-red-600" : reporte.tributos.porcentajeTopeMensual >= 62.5 ? "bg-amber-500" : "bg-emerald-600"}`}
                  style={{ width: `${Math.min(100, reporte.tributos.porcentajeTopeMensual)}%` }}
                />
              </div>
            </div>
          )}

          {reporte.tributos.porcentajeTopeAnual !== null && infoRegimen.topeAnualSoles && (
            <div>
              <div className="flex justify-between text-xs text-gray-600">
                <span>Tope anual (S/ {infoRegimen.topeAnualSoles.toLocaleString("es-PE")})</span>
                <span>
                  S/ {reporte.resumenPen.ingresosAcumuladosAnio.toFixed(2)} ({reporte.tributos.porcentajeTopeAnual}%)
                </span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-gray-100">
                <div
                  className={`h-full ${reporte.tributos.porcentajeTopeAnual >= 85 ? "bg-red-600" : "bg-blue-600"}`}
                  style={{ width: `${Math.min(100, reporte.tributos.porcentajeTopeAnual)}%` }}
                />
              </div>
            </div>
          )}
        </section>
      )}

      {/* Desglose por tipo de afectación IGV */}
      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Desglose de operaciones del mes (PEN)</h2>
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
          <div>
            <p className="text-xs text-gray-500">Op. Gravadas (10)</p>
            <p className="font-medium text-gray-900">S/ {reporte.resumenPen.opGravadas.toFixed(2)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Op. Exoneradas (20)</p>
            <p className="font-medium text-gray-900">S/ {reporte.resumenPen.opExoneradas.toFixed(2)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Op. Inafectas (30)</p>
            <p className="font-medium text-gray-900">S/ {reporte.resumenPen.opInafectas.toFixed(2)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Exportación (40)</p>
            <p className="font-medium text-gray-900">S/ {reporte.resumenPen.opExportacion.toFixed(2)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Gratuitas (ref.)</p>
            <p className="font-medium text-gray-900">S/ {reporte.resumenPen.opGratuitas.toFixed(2)}</p>
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          Comprobantes contabilizados (ACEPTADOS/OBSERVADOS): {reporte.conteoPorTipo.facturas} Factura(s),{" "}
          {reporte.conteoPorTipo.boletas} Boleta(s), {reporte.conteoPorTipo.notasCredito} Nota(s) de Crédito (restan),{" "}
          {reporte.conteoPorTipo.notasDebito} Nota(s) de Débito (suman).
        </p>
      </section>

      {/* Registro de ventas del período */}
      <section className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-gray-900">
            Registro de Ventas — {MESES[mes - 1]} {anio}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-xs">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-gray-500">Fecha</th>
                <th className="px-3 py-2 text-left font-medium text-gray-500">Doc.</th>
                <th className="px-3 py-2 text-left font-medium text-gray-500">Cliente</th>
                <th className="px-3 py-2 text-right font-medium text-gray-500">Gravada</th>
                <th className="px-3 py-2 text-right font-medium text-gray-500">Exo/Inaf/Exp</th>
                <th className="px-3 py-2 text-right font-medium text-gray-500">IGV</th>
                <th className="px-3 py-2 text-right font-medium text-gray-500">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {reporte.filas.map((f) => (
                <tr key={f.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2 text-gray-700">{formatearFechaPeru(f.fechaEmision)}</td>
                  <td className="px-3 py-2">
                    <Link href={`/dashboard/comprobantes/${f.id}`} className="font-medium text-gray-900 hover:underline">
                      {f.serie}-{f.correlativo}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-gray-700">
                    {f.clienteNumDoc} · {f.clienteRazonSocial}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {f.moneda} {f.opGravadas.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {f.moneda} {(f.opExoneradas + f.opInafectas + f.opExportacion).toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right text-gray-700">
                    {f.moneda} {f.igv.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-gray-900">
                    {f.moneda} {f.total.toFixed(2)}
                  </td>
                </tr>
              ))}
              {reporte.filas.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-gray-400">
                    No hay comprobantes aceptados en {MESES[mes - 1]} {anio}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Comparador de los 4 regímenes tributarios para RUC 10 */}
      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-1 text-sm font-semibold text-gray-900">
          Los 4 Regímenes Tributarios para RUC 10 (UIT {anio}: S/ {UIT_2026.toLocaleString("es-PE")})
        </h2>
        <p className="mb-3 text-xs text-gray-500">
          QubiraFact valida automáticamente los comprobantes permitidos, el IGV y el cálculo tributario según el régimen
          configurado en tu emisor.
        </p>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-xs">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-2 text-left font-medium text-gray-500">Régimen</th>
                <th className="px-3 py-2 text-left font-medium text-gray-500">Tope ingresos</th>
                <th className="px-3 py-2 text-left font-medium text-gray-500">Comprobantes</th>
                <th className="px-3 py-2 text-left font-medium text-gray-500">Tributos mensuales</th>
                <th className="px-3 py-2 text-left font-medium text-gray-500">DJ Anual</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {LISTA_REGIMENES.map((r) => {
                const esActual = r.codigo === reporte.emisor.regimenTributario;
                return (
                  <tr key={r.codigo} className={esActual ? "bg-gray-50 font-medium" : ""}>
                    <td className="px-3 py-2 text-gray-900">
                      {r.nombreCorto} {esActual && <span className="ml-1 rounded bg-gray-900 px-1.5 py-0.5 text-[10px] text-white">Actual</span>}
                    </td>
                    <td className="px-3 py-2 text-gray-700">
                      {r.topeAnualSoles ? `Hasta S/ ${r.topeAnualSoles.toLocaleString("es-PE")}/año` : "Sin límite"}
                    </td>
                    <td className="px-3 py-2 text-gray-700">
                      {r.codigo === "NRUS" ? "Solo Boletas, NC/ND (B) y GRE" : "Facturas, Boletas, NC/ND y GRE"}
                    </td>
                    <td className="px-3 py-2 text-gray-700">{r.resumenTributos}</td>
                    <td className="px-3 py-2 text-gray-700">{r.notaDeclaracionAnual}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
