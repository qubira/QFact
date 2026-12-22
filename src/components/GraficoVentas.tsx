import { MESES } from "@/lib/etiquetas";
import { monto } from "@/lib/formato";
import type { VentasMes } from "@/server/comprobantes/resumen";

const compacto = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

// Ventas de los últimos meses, una sola serie. Cada columna lleva su valor
// encima; el detalle (IGV y cantidad) sale al pasar el mouse o enfocar.
export function GraficoVentas({ meses }: { meses: VentasMes[] }) {
  const maximo = Math.max(...meses.map((m) => m.total), 1);

  return (
    <ol className="flex h-52 items-stretch gap-2 sm:gap-4" aria-label="Ventas por mes">
      {meses.map((m, i) => {
        const actual = i === meses.length - 1;
        const nombre = MESES[m.mes - 1];
        return (
          <li
            key={`${m.anio}-${m.mes}`}
            tabIndex={0}
            aria-label={`${nombre} ${m.anio}: ${monto(m.total)}, IGV ${monto(m.igv)}, ${m.cantidad} comprobantes`}
            className="group relative flex min-w-0 flex-1 flex-col items-center rounded-md"
          >
            <div className="flex w-full flex-1 flex-col items-center justify-end border-b border-linea-fuerte">
              <span className={`cifra mb-1 text-xs ${actual ? "font-bold" : "text-tinta-suave"}`}>
                {m.total === 0 ? "0" : compacto.format(m.total)}
              </span>
              <div
                className={`w-full max-w-9 rounded-t transition-colors ${
                  actual ? "bg-marca-600" : "bg-marca-400 group-hover:bg-marca-500"
                }`}
                style={{ height: `${(Math.max(0, m.total) / maximo) * 78}%` }}
              />
            </div>
            <span className={`mt-2 text-xs ${actual ? "font-bold" : "text-tinta-suave"}`}>{nombre.slice(0, 3)}</span>

            <div
              aria-hidden
              className={`pointer-events-none absolute bottom-10 z-10 hidden w-40 rounded-lg bg-marca-950 px-3 py-2 text-left text-xs text-white shadow-(--shadow-flotante) group-hover:block group-focus:block ${
                i < 2 ? "left-0" : "right-0"
              }`}
            >
              <p className="font-semibold">
                {nombre} {m.anio}
              </p>
              <p className="cifra mt-1">Ventas {monto(m.total)}</p>
              <p className="cifra">IGV {monto(m.igv)}</p>
              <p className="cifra">
                {m.cantidad} comprobante{m.cantidad === 1 ? "" : "s"}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Medidor({
  valor,
  maximo,
  aviso,
  peligro,
  etiqueta,
}: {
  valor: number;
  maximo: number;
  aviso: number;
  peligro: number;
  etiqueta: string;
}) {
  const color = valor >= peligro ? "bg-error" : valor >= aviso ? "bg-aji-500" : "bg-marca-500";
  return (
    <div
      role="meter"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={maximo}
      aria-valuenow={valor}
      className="h-2.5 overflow-hidden rounded-full bg-marca-100"
    >
      <div
        className={`h-full rounded-full ${color}`}
        style={{ width: `${Math.min(100, Math.max(0, (valor / maximo) * 100))}%` }}
      />
    </div>
  );
}
