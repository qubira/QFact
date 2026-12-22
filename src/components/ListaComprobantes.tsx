import Link from "next/link";
import type { EstadoComprobante, TipoComprobante } from "@/generated/prisma/enums";
import { documentoIdentidad, NOMBRE_TIPO } from "@/lib/etiquetas";
import { fecha, monto } from "@/lib/formato";
import { EstadoChip, Tabla } from "./ui";

interface Fila {
  id: string;
  serie: string;
  correlativo: number;
  tipoComprobante: TipoComprobante;
  clienteTipoDoc?: string;
  clienteNumDoc?: string;
  clienteRazonSocial: string;
  fechaEmision: Date;
  moneda: string;
  total: { toString(): string };
  estado: EstadoComprobante;
}

export function ListaComprobantes({ comprobantes }: { comprobantes: Fila[] }) {
  return (
    <>
      {/* En el celular, una lista: la tabla obligaría a desplazarse para ver el total y el estado. */}
      <ul className="divide-y divide-linea sm:hidden">
        {comprobantes.map((c) => (
          <li key={c.id}>
            <Link href={`/dashboard/comprobantes/${c.id}`} className="block space-y-1 px-5 py-3 active:bg-marca-50">
              <span className="flex justify-between gap-3 font-semibold">
                <span className="cifra text-marca-600">
                  {c.serie}-{c.correlativo}
                </span>
                <span className="cifra">{monto(c.total, c.moneda)}</span>
              </span>
              <span className="block truncate">{c.clienteRazonSocial}</span>
              <span className="flex items-center justify-between gap-3 text-tinta-suave">
                <span className="text-[0.8125rem]">
                  {NOMBRE_TIPO[c.tipoComprobante]} · {fecha(c.fechaEmision)}
                </span>
                <EstadoChip estado={c.estado} />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="hidden sm:block">
        <Tabla etiqueta="Comprobantes">
          <thead>
            <tr>
              <th>Número</th>
              <th>Cliente</th>
              <th>Fecha</th>
              <th className="num">Total</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {comprobantes.map((c) => (
              <tr key={c.id}>
                <td className="whitespace-nowrap">
                  <Link href={`/dashboard/comprobantes/${c.id}`} className="enlace cifra">
                    {c.serie}-{c.correlativo}
                  </Link>
                  <span className="block text-xs text-tinta-suave">{NOMBRE_TIPO[c.tipoComprobante]}</span>
                </td>
                <td className="min-w-48">
                  {c.clienteRazonSocial}
                  {c.clienteTipoDoc && (
                    <span className="cifra block text-xs text-tinta-suave">
                      {documentoIdentidad(c.clienteTipoDoc, c.clienteNumDoc ?? "")}
                    </span>
                  )}
                </td>
                <td className="cifra whitespace-nowrap">{fecha(c.fechaEmision)}</td>
                <td className="num font-semibold">{monto(c.total, c.moneda)}</td>
                <td>
                  <EstadoChip estado={c.estado} />
                </td>
              </tr>
            ))}
          </tbody>
        </Tabla>
      </div>
    </>
  );
}
