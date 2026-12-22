import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, FilePlus2, ReceiptText, Search } from "lucide-react";
import { EstadoComprobante, TipoComprobante } from "@/generated/prisma/enums";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { puedeEscribir } from "@/lib/auth/permisos";
import { NOMBRE_ESTADO, NOMBRE_TIPO } from "@/lib/etiquetas";
import { buscarComprobantes, COMPROBANTES_POR_PAGINA } from "@/server/comprobantes/listar";
import { ListaComprobantes } from "@/components/ListaComprobantes";
import { Encabezado, Panel, SinEmisor, Vacio } from "@/components/ui";

export const metadata: Metadata = { title: "Comprobantes" };

const TIPOS = Object.values(TipoComprobante).filter((t) => t !== "GUIA_REMISION_REMITENTE");
const ESTADOS = Object.values(EstadoComprobante);

type Params = { tipo?: string; estado?: string; q?: string; pagina?: string };

export default async function ComprobantesPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }
  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) return <SinEmisor />;

  const params = await searchParams;
  const tipo = TIPOS.find((t) => t === params.tipo);
  const estado = params.estado === "PENDIENTES" ? "PENDIENTES" : ESTADOS.find((e) => e === params.estado);
  const q = params.q?.trim() || undefined;
  const pagina = Math.max(1, Math.trunc(Number(params.pagina)) || 1);

  const { total, comprobantes, paginas } = await buscarComprobantes(emisor.id, { tipo, estado, q, pagina });
  const filtrando = Boolean(tipo || estado || q);
  const emitir = puedeEscribir(sesion.rol) && (
    <Link href="/dashboard/comprobantes/nuevo" className="btn btn-primario">
      <FilePlus2 aria-hidden />
      Emitir comprobante
    </Link>
  );

  function enlacePagina(n: number) {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (tipo) query.set("tipo", tipo);
    if (estado) query.set("estado", estado);
    query.set("pagina", String(n));
    return `/dashboard/comprobantes?${query}`;
  }

  return (
    <>
      <Encabezado
        titulo="Comprobantes"
        descripcion="Facturas, boletas y notas emitidas, con la respuesta de SUNAT."
        acciones={emitir}
      />

      <form method="GET" className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-64">
          <Search aria-hidden className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-tinta-suave" />
          <input
            name="q"
            type="search"
            defaultValue={q}
            aria-label="Buscar comprobante"
            placeholder="Cliente, RUC, DNI o número (F001-12)"
            className="control pl-9!"
          />
        </div>
        <select name="tipo" defaultValue={tipo ?? ""} aria-label="Tipo" className="control w-auto!">
          <option value="">Todos los tipos</option>
          {TIPOS.map((t) => (
            <option key={t} value={t}>
              {NOMBRE_TIPO[t]}
            </option>
          ))}
        </select>
        <select name="estado" defaultValue={estado ?? ""} aria-label="Estado" className="control w-auto!">
          <option value="">Todos los estados</option>
          <option value="PENDIENTES">Sin respuesta de SUNAT</option>
          {ESTADOS.map((e) => (
            <option key={e} value={e}>
              {NOMBRE_ESTADO[e]}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-secundario">
          Filtrar
        </button>
        {filtrando && (
          <Link href="/dashboard/comprobantes" className="btn btn-sutil">
            Limpiar
          </Link>
        )}
      </form>

      <Panel sinRelleno>
        {comprobantes.length > 0 ? (
          <ListaComprobantes comprobantes={comprobantes} />
        ) : filtrando || pagina > 1 ? (
          <Vacio
            icono={<Search aria-hidden />}
            titulo="Ningún comprobante coincide"
            accion={
              <Link href="/dashboard/comprobantes" className="btn btn-secundario">
                Ver todos
              </Link>
            }
          >
            Prueba con otro nombre, RUC o número, o quita los filtros.
          </Vacio>
        ) : (
          <Vacio icono={<ReceiptText aria-hidden />} titulo="Todavía no emites comprobantes" accion={emitir}>
            Aquí quedarán todos, con su PDF, XML y la constancia de SUNAT.
          </Vacio>
        )}
      </Panel>

      {total > 0 && (
        <nav aria-label="Páginas" className="flex flex-wrap items-center justify-between gap-3 text-tinta-suave">
          <p className="cifra">
            {comprobantes.length > 0 &&
              `${(pagina - 1) * COMPROBANTES_POR_PAGINA + 1}–${(pagina - 1) * COMPROBANTES_POR_PAGINA + comprobantes.length} de `}
            {total} comprobante{total === 1 ? "" : "s"}
          </p>
          {paginas > 1 && (
            <div className="flex gap-2">
              {pagina > 1 && (
                <Link href={enlacePagina(Math.min(pagina - 1, paginas))} className="btn btn-secundario btn-chico">
                  <ChevronLeft aria-hidden />
                  Anterior
                </Link>
              )}
              {pagina < paginas && (
                <Link href={enlacePagina(pagina + 1)} className="btn btn-secundario btn-chico">
                  Siguiente
                  <ChevronRight aria-hidden />
                </Link>
              )}
            </div>
          )}
        </nav>
      )}
    </>
  );
}
