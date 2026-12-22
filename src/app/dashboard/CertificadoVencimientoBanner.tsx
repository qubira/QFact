import Link from "next/link";
import { obtenerInfoCertificadoActivo } from "@/server/tenants/certificados";
import { evaluarVencimientoCertificado } from "@/lib/certificadoVencimiento";
import { fecha } from "@/lib/formato";
import { Aviso } from "@/components/ui";

export async function CertificadoVencimientoBanner({ emisorId }: { emisorId: string }) {
  const certificado = await obtenerInfoCertificadoActivo(emisorId);
  if (!certificado) return null;

  const { estado, diasParaVencer } = evaluarVencimientoCertificado(certificado.fechaVencimiento);
  if (estado === "vigente") return null;

  const cuando = fecha(certificado.fechaVencimiento);
  const accion = (
    <Link href="/dashboard/emisor#certificado" className="btn btn-secundario btn-chico">
      Subir certificado
    </Link>
  );

  return estado === "vencido" ? (
    <Aviso tono="error" titulo={`El certificado digital venció el ${cuando}`} accion={accion}>
      No podrás firmar comprobantes nuevos hasta subir uno vigente.
    </Aviso>
  ) : (
    <Aviso
      tono="aviso"
      titulo={`El certificado digital vence en ${diasParaVencer} día${diasParaVencer === 1 ? "" : "s"} (${cuando})`}
      accion={accion}
    >
      Renuévalo antes de esa fecha para no dejar de emitir.
    </Aviso>
  );
}
