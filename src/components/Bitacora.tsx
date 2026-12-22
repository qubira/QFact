import type { EstadoComprobante } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { NOMBRE_ESTADO } from "@/lib/etiquetas";
import { fechaHora } from "@/lib/formato";
import { Panel } from "./ui";

interface Evento {
  id: string;
  createdAt: Date;
  estadoAnterior: EstadoComprobante | null;
  estadoNuevo: EstadoComprobante;
  detalle: Prisma.JsonValue;
}

const TEXTO_ORIGEN: Record<string, string> = {
  creacion: "Se creó el documento",
  firma: "Se firmó con tu certificado digital",
  "envio-soap-claim": "Se envió a SUNAT",
  "envio-claim": "Se envió a SUNAT",
  "ticket-recibido": "SUNAT lo recibió y lo está procesando",
  "envio-error-red": "El envío no se completó",
  "envio-soap-fault": "SUNAT lo rechazó",
  "envio-api-error": "SUNAT lo rechazó",
  "consulta-error": "SUNAT lo rechazó",
  "error-emision": "No se pudo completar la emisión",
};

function campo(detalle: Prisma.JsonValue, nombre: string): string | undefined {
  if (!detalle || typeof detalle !== "object" || Array.isArray(detalle)) return undefined;
  const valor = detalle[nombre];
  return typeof valor === "string" ? valor : undefined;
}

// Motivo del último intento fallido, para mostrarlo junto al botón de reintentar.
export function ultimoError(eventos: Evento[]): string | undefined {
  const ultimo = eventos[eventos.length - 1];
  return ultimo && campo(ultimo.detalle, "origen") === "error-emision" ? campo(ultimo.detalle, "mensaje") : undefined;
}

export function Bitacora({ eventos }: { eventos: Evento[] }) {
  return (
    <Panel titulo="Historial">
      <ol className="space-y-4">
        {eventos.map((evento) => {
          const origen = campo(evento.detalle, "origen") ?? "";
          const mensaje = campo(evento.detalle, "origen") === "error-emision" ? campo(evento.detalle, "mensaje") : null;
          return (
            <li key={evento.id} className="flex gap-3">
              <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-marca-300" />
              <div className="min-w-0">
                <p className="font-medium">
                  {TEXTO_ORIGEN[origen] ??
                    (evento.estadoAnterior ? `Pasó a ${NOMBRE_ESTADO[evento.estadoNuevo]}` : TEXTO_ORIGEN.creacion)}
                </p>
                {mensaje && <p className="text-tinta-suave [overflow-wrap:anywhere]">{mensaje}</p>}
                <time dateTime={evento.createdAt.toISOString()} className="cifra text-xs text-tinta-suave">
                  {fechaHora(evento.createdAt)}
                </time>
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
