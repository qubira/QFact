import { cloneElement, isValidElement, useId } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronLeft, Info, XCircle } from "lucide-react";
import type { EstadoComprobante, EstadoHomologacion } from "@/generated/prisma/enums";
import { NOMBRE_ESTADO, NOMBRE_HOMOLOGACION } from "@/lib/etiquetas";

export type Tono = "ok" | "aviso" | "error" | "info" | "neutro" | "marca";

const TONO_CHIP: Record<Tono, string> = {
  ok: "bg-ok-fondo text-ok",
  aviso: "bg-aviso-fondo text-aviso",
  error: "bg-error-fondo text-error",
  info: "bg-info-fondo text-info",
  neutro: "bg-lienzo text-tinta-suave ring-1 ring-inset ring-linea",
  marca: "bg-marca-100 text-marca-700",
};

export function Chip({ tono = "neutro", children }: { tono?: Tono; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONO_CHIP[tono]}`}
    >
      {children}
    </span>
  );
}

const TONO_ESTADO: Record<EstadoComprobante, Tono> = {
  BORRADOR: "aviso",
  FIRMADO: "aviso",
  ENVIADO: "info",
  ACEPTADO: "ok",
  OBSERVADO: "aviso",
  RECHAZADO: "error",
  ANULADO: "neutro",
};

export function EstadoChip({ estado }: { estado: EstadoComprobante }) {
  return (
    <Chip tono={TONO_ESTADO[estado]}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {NOMBRE_ESTADO[estado]}
    </Chip>
  );
}

const TONO_HOMOLOGACION: Record<EstadoHomologacion, Tono> = { PENDIENTE: "neutro", EN_BETA: "info", HOMOLOGADO: "ok" };

export function HomologacionChip({ estado }: { estado: EstadoHomologacion }) {
  return <Chip tono={TONO_HOMOLOGACION[estado]}>{NOMBRE_HOMOLOGACION[estado]}</Chip>;
}

const TONO_AVISO = {
  ok: { clase: "border-ok/25 bg-ok-fondo text-ok", Icono: CheckCircle2 },
  aviso: { clase: "border-aviso/25 bg-aviso-fondo text-aviso", Icono: AlertTriangle },
  error: { clase: "border-error/25 bg-error-fondo text-error", Icono: XCircle },
  info: { clase: "border-info/20 bg-info-fondo text-info", Icono: Info },
} as const;

export function Aviso({
  tono,
  titulo,
  children,
  accion,
}: {
  tono: keyof typeof TONO_AVISO;
  titulo?: string;
  children?: React.ReactNode;
  accion?: React.ReactNode;
}) {
  const { clase, Icono } = TONO_AVISO[tono];
  return (
    <div
      role={tono === "error" ? "alert" : "status"}
      className={`flex flex-wrap items-start gap-x-3 gap-y-2 rounded-lg border px-4 py-3 text-sm ${clase}`}
    >
      <Icono aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1 basis-56 space-y-0.5">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div className="max-w-[75ch] text-tinta">{children}</div>}
      </div>
      {accion}
    </div>
  );
}

export function Encabezado({
  titulo,
  descripcion,
  acciones,
  volver,
}: {
  titulo: React.ReactNode;
  descripcion?: React.ReactNode;
  acciones?: React.ReactNode;
  volver?: { href: string; texto: string };
}) {
  return (
    <header className="space-y-3">
      {volver && (
        <Link href={volver.href} className="enlace inline-flex items-center gap-1 text-[0.8125rem]">
          <ChevronLeft aria-hidden className="size-4" />
          {volver.texto}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 space-y-1">
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-bold tracking-tight">{titulo}</h1>
          {descripcion && <div className="max-w-[70ch] text-tinta-suave">{descripcion}</div>}
        </div>
        {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
      </div>
    </header>
  );
}

export function Panel({
  titulo,
  descripcion,
  acciones,
  children,
  sinRelleno = false,
  id,
}: {
  titulo?: React.ReactNode;
  descripcion?: React.ReactNode;
  acciones?: React.ReactNode;
  children: React.ReactNode;
  sinRelleno?: boolean;
  id?: string;
}) {
  return (
    <section id={id} className="panel min-w-0 scroll-mt-6 overflow-hidden">
      {titulo && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-linea px-5 py-4">
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-base font-semibold">{titulo}</h2>
            {descripcion && <p className="max-w-[70ch] text-[0.8125rem] text-tinta-suave">{descripcion}</p>}
          </div>
          {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
        </div>
      )}
      <div className={sinRelleno ? "" : "p-5"}>{children}</div>
    </section>
  );
}

// Tabla con scroll horizontal propio: en el celular se desplaza la tabla, no la página.
export function Tabla({ children, etiqueta }: { children: React.ReactNode; etiqueta: string }) {
  return (
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={etiqueta}>
      <table className="tabla">{children}</table>
    </div>
  );
}

export function Vacio({
  icono,
  titulo,
  children,
  accion,
}: {
  icono: React.ReactNode;
  titulo: string;
  children?: React.ReactNode;
  accion?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 rounded-xl bg-marca-100 p-3 text-marca-600 [&_svg]:size-6">{icono}</div>
      <p className="text-base font-semibold">{titulo}</p>
      {children && <div className="mt-1 max-w-[46ch] text-tinta-suave">{children}</div>}
      {accion && <div className="mt-5">{accion}</div>}
    </div>
  );
}

export function Campo({
  etiqueta,
  ayuda,
  className = "",
  children,
}: {
  etiqueta: React.ReactNode;
  ayuda?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  // La ayuda va fuera del <label>: dentro, un lector de pantalla la leería
  // como parte del nombre del campo en vez de como descripción.
  const ayudaId = useId();
  const control =
    ayuda && isValidElement<React.AriaAttributes>(children)
      ? cloneElement(children, { "aria-describedby": ayudaId })
      : children;

  return (
    <div className={`min-w-0 ${className}`}>
      <label className="block">
        <span className="etiqueta">{etiqueta}</span>
        {control}
      </label>
      {ayuda && (
        <p id={ayudaId} className="ayuda">
          {ayuda}
        </p>
      )}
    </div>
  );
}

export function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.8125rem] text-tinta-suave">{etiqueta}</dt>
      <dd className="mt-0.5 font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

export function SinEmisor() {
  return (
    <Aviso tono="aviso" titulo="Tu cuenta todavía no tiene un emisor">
      Contacta a QUBIRA para registrar el RUC con el que vas a emitir.
    </Aviso>
  );
}
