import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, Landmark } from "lucide-react";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { anioMesPeru } from "@/lib/fechaPeru";
import { MESES } from "@/lib/etiquetas";
import { fecha, monto } from "@/lib/formato";
import { leerPeriodo } from "@/lib/periodo";
import { obtenerReporteTributarioMensual } from "@/server/tributos/reporteMensual";
import { LISTA_REGIMENES, REGIMENES_TRIBUTARIOS, UIT_2026 } from "@/server/sunat/regimenes";
import { Medidor } from "@/components/GraficoVentas";
import { SelectorPeriodo } from "@/components/SelectorPeriodo";
import { Aviso, Chip, Dato, Encabezado, Panel, SinEmisor, Tabla, Vacio } from "@/components/ui";

export const metadata: Metadata = { title: "Tributos" };

const TONO_ALERTA = { danger: "error", warning: "aviso", info: "info" } as const;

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
  if (!emisor) return <SinEmisor />;

  const hoy = anioMesPeru(new Date());
  const { anio, mes } = leerPeriodo(await searchParams, hoy);
  const { resumenPen, tributos, conteoPorTipo, filas } = await obtenerReporteTributarioMensual(emisor.id, anio, mes);
  const regimen = REGIMENES_TRIBUTARIOS[emisor.regimenTributario];
  const esNrus = emisor.regimenTributario === "NRUS";
  const periodo = `${MESES[mes - 1]} ${anio}`;

  return (
    <>
      <Encabezado
        titulo="Tributos"
        descripcion={
          <>
            Estimado según tus comprobantes aceptados en el {regimen.nombre}.{" "}
            <Link href="/dashboard/emisor" className="enlace">
              Cambiar régimen
            </Link>
          </>
        }
        acciones={
          <a href={`/dashboard/tributos/export?anio=${anio}&mes=${mes}`} className="btn btn-secundario">
            <Download aria-hidden />
            Exportar CSV
          </a>
        }
      />

      <SelectorPeriodo anio={anio} mes={mes} anioActual={hoy.anio} />

      {tributos.alertas.map((alerta) => (
        <Aviso key={alerta.mensaje} tono={TONO_ALERTA[alerta.nivel]}>
          {alerta.mensaje}
        </Aviso>
      ))}

      <section className="panel grid lg:grid-cols-[2fr_3fr]">
        <div className="border-b border-linea p-6 lg:border-b-0 lg:border-r">
          <h2 className="text-tinta-suave">Tributos estimados de {MESES[mes - 1].toLowerCase()}</h2>
          <p className="cifra mt-1 text-4xl font-bold tracking-tight">{monto(tributos.totalTributosEstimados)}</p>
          <p className="mt-2 text-tinta-suave">
            {esNrus ? "Cuota única del mes." : "El IGV baja cuando restas el de tus compras."}
          </p>
        </div>
        <dl className="grid content-center gap-x-8 gap-y-5 p-6 sm:grid-cols-2">
          <Cifra etiqueta="Ingresos netos del mes" nota={`Facturado con IGV: ${monto(resumenPen.totalBrutoMes)}`}>
            {monto(resumenPen.ingresosNetosMes)}
          </Cifra>
          <Cifra etiqueta={`Acumulado ${anio}`} nota="Ingresos netos desde enero">
            {monto(resumenPen.ingresosAcumuladosAnio)}
          </Cifra>
          <Cifra etiqueta="IGV de ventas" nota={esNrus ? "Incluido en la cuota única" : "Débito fiscal, 18%"}>
            {monto(tributos.igvDebitoFiscal)}
          </Cifra>
          <Cifra
            etiqueta={tributos.etiquetaRenta}
            nota={
              esNrus
                ? `Categoría sugerida: ${tributos.categoriaNrusSugerida}`
                : regimen.requiereDeclaracionAnual
                  ? "Se regulariza en la declaración anual"
                  : "Pago definitivo del mes"
            }
          >
            {monto(tributos.cuotaNrus ?? tributos.impuestoRentaMensual)}
          </Cifra>
        </dl>
      </section>

      {(tributos.porcentajeTopeMensual !== null || tributos.porcentajeTopeAnual !== null) && (
        <Panel titulo="Topes de tu régimen" descripcion="Si los superas, SUNAT te exige cambiar de régimen o categoría.">
          <div className="grid gap-6 sm:grid-cols-2">
            {tributos.porcentajeTopeMensual !== null && regimen.topeMensualSoles && (
              <Tope
                titulo="Este mes"
                valor={resumenPen.totalBrutoMes}
                tope={regimen.topeMensualSoles}
                porcentaje={tributos.porcentajeTopeMensual}
                aviso={62.5}
                peligro={90}
              />
            )}
            {tributos.porcentajeTopeAnual !== null && regimen.topeAnualSoles && (
              <Tope
                titulo={`En ${anio}`}
                valor={resumenPen.ingresosAcumuladosAnio}
                tope={regimen.topeAnualSoles}
                porcentaje={tributos.porcentajeTopeAnual}
                aviso={70}
                peligro={85}
              />
            )}
          </div>
        </Panel>
      )}

      <Panel
        titulo="Operaciones por tipo"
        descripcion={`Facturas: ${conteoPorTipo.facturas}. Boletas: ${conteoPorTipo.boletas}. Notas de crédito, que restan: ${conteoPorTipo.notasCredito}. Notas de débito: ${conteoPorTipo.notasDebito}.`}
      >
        <dl className="cifra grid grid-cols-2 gap-5 sm:grid-cols-5">
          <Dato etiqueta="Gravadas">{monto(resumenPen.opGravadas)}</Dato>
          <Dato etiqueta="Exoneradas">{monto(resumenPen.opExoneradas)}</Dato>
          <Dato etiqueta="Inafectas">{monto(resumenPen.opInafectas)}</Dato>
          <Dato etiqueta="Exportación">{monto(resumenPen.opExportacion)}</Dato>
          <Dato etiqueta="Gratuitas (referencial)">{monto(resumenPen.opGratuitas)}</Dato>
        </dl>
      </Panel>

      <Panel titulo={`Registro de ventas, ${periodo.toLowerCase()}`} sinRelleno>
        {filas.length === 0 ? (
          <Vacio icono={<Landmark aria-hidden />} titulo={`Sin ventas en ${periodo.toLowerCase()}`}>
            Solo se cuentan los comprobantes que SUNAT aceptó.
          </Vacio>
        ) : (
          <Tabla etiqueta="Registro de ventas">
            <thead>
              <tr>
                <th>Número</th>
                <th>Fecha</th>
                <th>Cliente</th>
                <th className="num">Gravada</th>
                <th className="num">No gravada</th>
                <th className="num">IGV</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.id}>
                  <td className="whitespace-nowrap">
                    <Link href={`/dashboard/comprobantes/${f.id}`} className="enlace cifra">
                      {f.serie}-{f.correlativo}
                    </Link>
                  </td>
                  <td className="cifra whitespace-nowrap">{fecha(f.fechaEmision)}</td>
                  <td className="min-w-44">
                    {f.clienteRazonSocial}
                    {f.clienteTipoDoc !== "-" && (
                      <span className="cifra block text-xs text-tinta-suave">{f.clienteNumDoc}</span>
                    )}
                  </td>
                  <td className="num">{monto(f.opGravadas, f.moneda)}</td>
                  <td className="num">{monto(f.opExoneradas + f.opInafectas + f.opExportacion, f.moneda)}</td>
                  <td className="num">{monto(f.igv, f.moneda)}</td>
                  <td className="num font-semibold">{monto(f.total, f.moneda)}</td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        )}
      </Panel>

      <Panel titulo="Compara los regímenes" descripcion={`Topes calculados con la UIT 2026: ${monto(UIT_2026)}.`} sinRelleno>
        <Tabla etiqueta="Comparación de regímenes tributarios">
          <thead>
            <tr>
              <th>Régimen</th>
              <th>Tope anual</th>
              <th>Comprobantes</th>
              <th>Cada mes</th>
              <th>Cada año</th>
            </tr>
          </thead>
          <tbody>
            {LISTA_REGIMENES.map((r) => (
              <tr key={r.codigo} className={r.codigo === emisor.regimenTributario ? "bg-marca-50" : undefined}>
                <td className="min-w-32 font-semibold">
                  {r.nombreCorto}
                  {r.codigo === emisor.regimenTributario && (
                    <span className="mt-1 block">
                      <Chip tono="marca">El tuyo</Chip>
                    </span>
                  )}
                </td>
                <td className="cifra whitespace-nowrap">
                  {r.topeAnualSoles ? `S/ ${r.topeAnualSoles.toLocaleString("en-US")}` : "Sin límite"}
                </td>
                <td className="min-w-40">{r.codigo === "NRUS" ? "Boletas, sus notas y guías" : "Todos"}</td>
                <td className="min-w-60">{r.resumenTributos}</td>
                <td className="min-w-60">{r.notaDeclaracionAnual}</td>
              </tr>
            ))}
          </tbody>
        </Tabla>
      </Panel>
    </>
  );
}

function Cifra({ etiqueta, nota, children }: { etiqueta: string; nota: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-tinta-suave">{etiqueta}</dt>
      <dd className="cifra mt-0.5 text-lg font-bold">{children}</dd>
      <dd className="cifra text-xs text-tinta-suave">{nota}</dd>
    </div>
  );
}

function Tope({
  titulo,
  valor,
  tope,
  porcentaje,
  aviso,
  peligro,
}: {
  titulo: string;
  valor: number;
  tope: number;
  porcentaje: number;
  aviso: number;
  peligro: number;
}) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="font-medium">{titulo}</span>
        <span className="cifra text-[0.8125rem] text-tinta-suave">
          {monto(valor)} de S/ {tope.toLocaleString("en-US")} ({porcentaje}%)
        </span>
      </div>
      <Medidor etiqueta={`Tope: ${titulo}`} valor={porcentaje} maximo={100} aviso={aviso} peligro={peligro} />
    </div>
  );
}
