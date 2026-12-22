import type { Metadata } from "next";
import { CircleCheck } from "lucide-react";
import type { EstadoComprobante } from "@/generated/prisma/enums";
import { exigirPlataforma } from "@/lib/auth/plataforma";
import { NOMBRE_TIPO } from "@/lib/etiquetas";
import { fecha, fechaHora } from "@/lib/formato";
import { listarComprobantesProblematicosGlobal } from "@/server/comprobantes/listar";
import { listarGuiasRemisionProblematicasGlobal } from "@/server/guiasRemision/listar";
import { Encabezado, EstadoChip, Panel, Tabla, Vacio } from "@/components/ui";

export const metadata: Metadata = { title: "Con problemas" };

interface FilaProblema {
  id: string;
  tipo: string;
  cuenta: string;
  ruc: string;
  numero: string;
  cliente: string;
  fechaEmision: Date;
  estado: EstadoComprobante;
  respuesta: string;
  updatedAt: Date;
}

function respuestaSunat(d: { cdrCodigoRespuesta: string | null; cdrDescripcion: string | null; ticket: string | null }) {
  if (d.cdrCodigoRespuesta) return `${d.cdrCodigoRespuesta}: ${d.cdrDescripcion ?? ""}`;
  return d.ticket ? `Sin respuesta, ticket ${d.ticket}` : "Sin respuesta";
}

export default async function ComprobantesAdminPage() {
  await exigirPlataforma();
  const [comprobantes, guias] = await Promise.all([
    listarComprobantesProblematicosGlobal(),
    listarGuiasRemisionProblematicasGlobal(),
  ]);

  const filas: FilaProblema[] = [
    ...comprobantes.map((c) => ({
      id: c.id,
      tipo: NOMBRE_TIPO[c.tipoComprobante],
      cuenta: c.emisor.tenant.nombreComercial,
      ruc: c.emisor.ruc,
      numero: `${c.serie}-${c.correlativo}`,
      cliente: c.clienteRazonSocial,
      fechaEmision: c.fechaEmision,
      estado: c.estado,
      respuesta: respuestaSunat(c),
      updatedAt: c.updatedAt,
    })),
    ...guias.map((g) => ({
      id: g.id,
      tipo: NOMBRE_TIPO.GUIA_REMISION_REMITENTE,
      cuenta: g.emisor.tenant.nombreComercial,
      ruc: g.emisor.ruc,
      numero: `${g.serie}-${g.correlativo}`,
      cliente: g.destinatarioRazonSocial,
      fechaEmision: g.fechaEmision,
      estado: g.estado,
      respuesta: respuestaSunat(g),
      updatedAt: g.updatedAt,
    })),
  ].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  return (
    <>
      <Encabezado
        titulo="Comprobantes con problemas"
        descripcion="De todos los clientes: rechazados u observados por SUNAT, y los que llevan más de una hora sin respuesta."
      />
      <Panel sinRelleno>
        {filas.length === 0 ? (
          <Vacio icono={<CircleCheck aria-hidden />} titulo="Nada pendiente">
            Ningún cliente tiene comprobantes o guías con problemas.
          </Vacio>
        ) : (
          <Tabla etiqueta="Comprobantes con problemas">
            <thead>
              <tr>
                <th>Documento</th>
                <th>Cliente de QUBIRA</th>
                <th>Emitido a</th>
                <th>Estado</th>
                <th>Respuesta de SUNAT</th>
                <th>Último cambio</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.id}>
                  <td className="whitespace-nowrap">
                    <span className="cifra font-semibold">{f.numero}</span>
                    <span className="cifra block text-xs text-tinta-suave">
                      {f.tipo}, {fecha(f.fechaEmision)}
                    </span>
                  </td>
                  <td className="min-w-36">
                    {f.cuenta}
                    <span className="cifra block text-xs text-tinta-suave">RUC {f.ruc}</span>
                  </td>
                  <td className="min-w-36">{f.cliente}</td>
                  <td>
                    <EstadoChip estado={f.estado} />
                  </td>
                  <td className="min-w-64 [overflow-wrap:anywhere]">{f.respuesta}</td>
                  <td className="cifra whitespace-nowrap text-tinta-suave">{fechaHora(f.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        )}
      </Panel>
    </>
  );
}
