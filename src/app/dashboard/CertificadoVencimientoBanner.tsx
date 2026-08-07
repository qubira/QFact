import { obtenerInfoCertificadoActivo } from "@/server/tenants/certificados";
import { evaluarVencimientoCertificado } from "@/lib/certificadoVencimiento";

export async function CertificadoVencimientoBanner({ emisorId }: { emisorId: string }) {
  const certificado = await obtenerInfoCertificadoActivo(emisorId);
  if (!certificado) return null;

  const { estado, diasParaVencer } = evaluarVencimientoCertificado(certificado.fechaVencimiento);
  const fechaTexto = certificado.fechaVencimiento.toISOString().slice(0, 10);

  if (estado === "vencido") {
    return (
      <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
        <p className="font-medium">El certificado digital venció el {fechaTexto}.</p>
        <p>No se pueden firmar comprobantes nuevos hasta subir un certificado vigente en la sección Emisor.</p>
      </div>
    );
  }

  if (estado === "por_vencer") {
    return (
      <div className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <p className="font-medium">
          El certificado digital vence en {diasParaVencer} día{diasParaVencer === 1 ? "" : "s"} ({fechaTexto}).
        </p>
        <p>Renuévalo antes de esa fecha para no interrumpir la emisión de comprobantes.</p>
      </div>
    );
  }

  return null;
}
