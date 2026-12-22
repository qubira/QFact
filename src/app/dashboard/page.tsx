import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Check, FilePlus2, ReceiptText } from "lucide-react";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { puedeEscribir } from "@/lib/auth/permisos";
import { MESES } from "@/lib/etiquetas";
import { monto } from "@/lib/formato";
import { obtenerConteoMensualActual } from "@/server/billing/conteoMensual";
import { obtenerResumenInicio } from "@/server/comprobantes/resumen";
import { obtenerInfoCertificadoActivo } from "@/server/tenants/certificados";
import { tieneCredencialSol } from "@/server/tenants/emisores";
import { GraficoVentas, Medidor } from "@/components/GraficoVentas";
import { ListaComprobantes } from "@/components/ListaComprobantes";
import { Aviso, Encabezado, Panel, SinEmisor, Vacio } from "@/components/ui";
import { CertificadoVencimientoBanner } from "./CertificadoVencimientoBanner";

export const metadata: Metadata = { title: "Inicio" };

export default async function InicioPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }
  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) return <SinEmisor />;

  const [resumen, conteo, certificado, tieneSol] = await Promise.all([
    obtenerResumenInicio(emisor.id),
    obtenerConteoMensualActual(emisor.id),
    obtenerInfoCertificadoActivo(emisor.id),
    tieneCredencialSol(emisor.id),
  ]);

  const mesActual = resumen.meses[resumen.meses.length - 1];
  const mesAnterior = resumen.meses[resumen.meses.length - 2];
  const variacion =
    mesAnterior.total > 0 ? Math.round(((mesActual.total - mesAnterior.total) / mesAnterior.total) * 100) : null;
  const editable = puedeEscribir(sesion.rol);

  const pasos = [
    { hecho: Boolean(certificado), texto: "Sube tu certificado digital", href: "/dashboard/emisor#certificado" },
    { hecho: tieneSol, texto: "Registra tu usuario y clave SOL", href: "/dashboard/emisor#sol" },
    { hecho: resumen.ultimos.length > 0, texto: "Emite tu primer comprobante", href: "/dashboard/comprobantes/nuevo" },
  ];
  const configurado = Boolean(certificado) && tieneSol;

  const pendientes = [
    {
      cantidad: resumen.sinEnviar,
      texto: "sin respuesta de SUNAT",
      singular: "comprobante",
      plural: "comprobantes",
      href: "/dashboard/comprobantes?estado=PENDIENTES",
    },
    {
      cantidad: resumen.rechazados,
      texto: "este mes",
      singular: "comprobante rechazado",
      plural: "comprobantes rechazados",
      href: "/dashboard/comprobantes?estado=RECHAZADO",
    },
    {
      cantidad: resumen.guiasPendientes,
      texto: "sin respuesta de SUNAT",
      singular: "guía",
      plural: "guías",
      href: "/dashboard/guias-remision",
    },
  ].filter((p) => p.cantidad > 0);

  return (
    <>
      <Encabezado
        titulo="Inicio"
        descripcion={`Así va ${emisor.nombreComercial || emisor.razonSocial} en ${MESES[mesActual.mes - 1].toLowerCase()} de ${mesActual.anio}.`}
      />

      {!configurado && (
        <Panel titulo="Prepara tu cuenta para emitir" descripcion="Sin estos datos SUNAT no puede recibir tus comprobantes.">
          <ol className="grid gap-3 sm:grid-cols-3">
            {pasos.map((paso, i) => (
              <li key={paso.texto}>
                <Link
                  href={paso.href}
                  className="flex h-full items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-marca-50"
                >
                  <span
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full font-bold ${
                      paso.hecho ? "bg-ok-fondo text-ok" : "bg-marca-100 text-marca-700"
                    }`}
                  >
                    {paso.hecho ? <Check aria-label="Listo" className="size-4" /> : i + 1}
                  </span>
                  <span className={paso.hecho ? "text-tinta-suave" : "font-semibold"}>{paso.texto}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Panel>
      )}

      <CertificadoVencimientoBanner emisorId={emisor.id} />

      {conteo.agotado ? (
        <Aviso tono="error" titulo={`Llegaste al límite de ${conteo.limite} comprobantes del mes`}>
          SUNAT no permite emitir más este mes con esta modalidad (SEE-SFS). Contacta a QUBIRA para cambiarla.
        </Aviso>
      ) : (
        conteo.alerta && (
          <Aviso tono="aviso" titulo={`Te quedan ${conteo.limite - conteo.cantidadEmitida} comprobantes este mes`}>
            SUNAT limita esta modalidad (SEE-SFS) a {conteo.limite} al mes. Si esperas superarlos seguido, consulta con
            QUBIRA otra modalidad.
          </Aviso>
        )
      )}

      <section className="panel grid lg:grid-cols-[2fr_3fr]">
        <div className="flex flex-col justify-between gap-8 p-6">
          <div>
            <h2 className="text-tinta-suave">Ventas de {MESES[mesActual.mes - 1].toLowerCase()}</h2>
            <p className="cifra mt-1 text-4xl font-bold tracking-tight">{monto(mesActual.total)}</p>
            <p className="mt-2 text-tinta-suave">
              {variacion === null
                ? "Con IGV, notas de crédito descontadas."
                : variacion === 0
                  ? `Igual que en ${MESES[mesAnterior.mes - 1].toLowerCase()}.`
                  : `${Math.abs(variacion)}% ${variacion > 0 ? "más" : "menos"} que en todo ${MESES[mesAnterior.mes - 1].toLowerCase()}.`}
            </p>
            {resumen.enDolares > 0 && (
              <p className="mt-1 text-tinta-suave">
                No incluye {resumen.enDolares} comprobante{resumen.enDolares === 1 ? "" : "s"} en dólares.
              </p>
            )}
          </div>

          <dl className="space-y-5">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-tinta-suave">IGV de tus ventas</dt>
              <dd className="cifra text-lg font-bold">{monto(mesActual.igv)}</dd>
            </div>
            <div>
              <div className="mb-2 flex items-baseline justify-between gap-4">
                <dt className="text-tinta-suave">Comprobantes emitidos</dt>
                <dd className="cifra">
                  <span className="text-lg font-bold">{conteo.cantidadEmitida}</span>
                  <span className="text-tinta-suave"> de {conteo.limite}</span>
                </dd>
              </div>
              <Medidor
                etiqueta="Comprobantes emitidos este mes"
                valor={conteo.cantidadEmitida}
                maximo={conteo.limite}
                aviso={conteo.umbralAlerta}
                peligro={conteo.limite}
              />
            </div>
          </dl>
        </div>

        <div className="border-t border-linea p-6 lg:border-l lg:border-t-0">
          <h2 className="mb-4 font-semibold">
            Últimos 6 meses <span className="font-normal text-tinta-suave">en soles</span>
          </h2>
          <GraficoVentas meses={resumen.meses} />
        </div>
      </section>

      {(pendientes.length > 0 || resumen.bajasPendientes.length > 0) && (
        <Panel titulo="Por atender" sinRelleno>
          <ul className="divide-y divide-linea">
            {pendientes.map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-marca-50">
                  <span className="cifra flex h-7 min-w-7 items-center justify-center rounded-full bg-aviso-fondo px-2 font-bold text-aviso">
                    {p.cantidad}
                  </span>
                  <span className="flex-1">
                    {p.cantidad === 1 ? p.singular : p.plural} {p.texto}
                  </span>
                  <ArrowRight aria-hidden className="size-4 text-tinta-suave" />
                </Link>
              </li>
            ))}
            {resumen.bajasPendientes.map((b) => (
              <li key={b.identificador}>
                <Link
                  href={`/dashboard/comprobantes/${b.comprobanteId}`}
                  className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-marca-50"
                >
                  <span className="cifra flex h-7 min-w-7 items-center justify-center rounded-full bg-info-fondo px-2 font-bold text-info">
                    1
                  </span>
                  <span className="flex-1">baja en proceso ({b.identificador})</span>
                  <ArrowRight aria-hidden className="size-4 text-tinta-suave" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel
        titulo="Últimos comprobantes"
        sinRelleno
        acciones={
          resumen.ultimos.length > 0 && (
            <Link href="/dashboard/comprobantes" className="enlace">
              Ver todos
            </Link>
          )
        }
      >
        {resumen.ultimos.length > 0 ? (
          <ListaComprobantes comprobantes={resumen.ultimos} />
        ) : (
          <Vacio
            icono={<ReceiptText aria-hidden />}
            titulo="Todavía no emites comprobantes"
            accion={
              editable && (
                <Link href="/dashboard/comprobantes/nuevo" className="btn btn-primario">
                  <FilePlus2 aria-hidden />
                  Emitir el primero
                </Link>
              )
            }
          >
            Cuando emitas una factura o boleta verás aquí si SUNAT la aceptó.
          </Vacio>
        )}
      </Panel>
    </>
  );
}
