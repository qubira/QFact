import { obtenerConteoMensualActual } from "@/server/billing/conteoMensual";

export async function ConteoMensualBanner({ emisorId }: { emisorId: string }) {
  const conteo = await obtenerConteoMensualActual(emisorId);
  const texto = `${conteo.cantidadEmitida} / ${conteo.limite} comprobantes emitidos este mes (límite SEE-SFS)`;

  if (conteo.agotado) {
    return (
      <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
        <p className="font-medium">Llegaste al límite mensual de SEE-SFS — {texto}.</p>
        <p>No se pueden emitir más comprobantes este mes con esta modalidad. Contactá a QUBIRA para migrar de modalidad.</p>
      </div>
    );
  }

  if (conteo.alerta) {
    return (
      <div className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <p className="font-medium">Te estás acercando al límite mensual de SEE-SFS — {texto}.</p>
        <p>Cuando llegues a {conteo.limite}, SEE-SFS no permite emitir más este mes. Si esperás superarlo seguido, conviene evaluar otra modalidad con QUBIRA.</p>
      </div>
    );
  }

  return <p className="mb-4 text-xs text-gray-400">{texto}</p>;
}
