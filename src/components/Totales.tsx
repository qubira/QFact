import { monto } from "@/lib/formato";

export function Totales({
  moneda,
  opGravadas,
  opExoneradas,
  opInafectas,
  opExportacion,
  opGratuitas,
  igv,
  total,
  className = "",
}: {
  moneda: string;
  opGravadas: number;
  opExoneradas: number;
  opInafectas: number;
  opExportacion: number;
  opGratuitas: number;
  igv: number;
  total: number;
  className?: string;
}) {
  const filas = [
    ["Op. gravada", opGravadas],
    ["Op. exonerada", opExoneradas],
    ["Op. inafecta", opInafectas],
    ["Exportación", opExportacion],
    ["Gratuita (referencial)", opGratuitas],
    ["IGV 18%", igv],
  ] as const;

  return (
    <dl className={`cifra space-y-1.5 ${className}`}>
      {filas.map(
        ([etiqueta, valor]) =>
          valor > 0 && (
            <div key={etiqueta} className="flex justify-between gap-4 text-tinta-suave">
              <dt>{etiqueta}</dt>
              <dd>{monto(valor, moneda)}</dd>
            </div>
          ),
      )}
      <div className="flex items-baseline justify-between gap-4 pt-1.5">
        <dt className="font-semibold">Total</dt>
        <dd className="text-xl font-bold">{monto(total, moneda)}</dd>
      </div>
    </dl>
  );
}
