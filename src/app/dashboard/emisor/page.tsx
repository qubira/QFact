import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { listarHomologaciones, listarSeries, tieneCredencialSol, tieneCredencialApiGre } from "@/server/tenants/emisores";
import { obtenerInfoCertificadoActivo } from "@/server/tenants/certificados";
import { EstadoHomologacionBadge } from "./EstadoHomologacionBadge";
import { SubirCertificadoForm } from "./SubirCertificadoForm";
import { RegistrarCredencialSolForm } from "./RegistrarCredencialSolForm";
import { RegistrarCredencialApiGreForm } from "./RegistrarCredencialApiGreForm";
import { CrearSerieForm } from "./CrearSerieForm";
import { ToggleSerieActivaButton } from "./ToggleSerieActivaButton";
import { CertificadoVencimientoBanner } from "../CertificadoVencimientoBanner";

export default async function EmisorPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }

  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) {
    return <p className="text-sm text-gray-600">No hay un emisor registrado para tu cuenta.</p>;
  }

  const [homologaciones, series, certificado, credencialSolConfigurada, credencialApiGreConfigurada] =
    await Promise.all([
      listarHomologaciones(emisor.id),
      listarSeries(emisor.id),
      obtenerInfoCertificadoActivo(emisor.id),
      tieneCredencialSol(emisor.id),
      tieneCredencialApiGre(emisor.id),
    ]);

  const certificadoVigente = certificado ? certificado.fechaVencimiento > new Date() : false;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Emisor</h1>
        <p className="text-sm text-gray-500">
          {emisor.razonSocial} — RUC {emisor.ruc}
        </p>
      </div>

      <CertificadoVencimientoBanner emisorId={emisor.id} />

      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Datos</h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <dt className="text-gray-500">Razón social</dt>
          <dd className="text-gray-900">{emisor.razonSocial}</dd>
          <dt className="text-gray-500">RUC</dt>
          <dd className="text-gray-900">{emisor.ruc}</dd>
          <dt className="text-gray-500">Dirección</dt>
          <dd className="text-gray-900">{emisor.direccion}</dd>
          <dt className="text-gray-500">Ambiente SUNAT</dt>
          <dd className="text-gray-900">{emisor.ambienteSunat}</dd>
        </dl>
      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Series</h2>
        <ul className="mb-4 space-y-1 text-sm text-gray-700">
          {series.map((serie) => (
            <li key={serie.id} className="flex items-center gap-2">
              <span>
                {serie.tipoComprobante}: {serie.serie} — correlativo actual {serie.correlativoActual}
                {!serie.activo && " (inactiva)"}
              </span>
              <ToggleSerieActivaButton id={serie.id} activo={serie.activo} />
            </li>
          ))}
        </ul>
        <CrearSerieForm />
      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Homologación (Beta → Producción)</h2>
        <ul className="space-y-2 text-sm text-gray-700">
          {homologaciones.map((homologacion) => (
            <li key={homologacion.id} className="flex items-center gap-2">
              <span className="w-36">{homologacion.tipoComprobante}</span>
              <EstadoHomologacionBadge estado={homologacion.estado} />
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Certificado digital</h2>
        {certificado ? (
          <div className="mb-4 space-y-1 text-sm text-gray-700">
            <p>Entidad certificadora: {certificado.entidadCertificadora}</p>
            <p>
              Vigente hasta: {certificado.fechaVencimiento.toISOString().slice(0, 10)}{" "}
              {certificadoVigente ? (
                <span className="text-green-700">(vigente)</span>
              ) : (
                <span className="text-red-700">(vencido)</span>
              )}
            </p>
          </div>
        ) : (
          <p className="mb-4 text-sm text-gray-500">No hay un certificado cargado todavía.</p>
        )}
        <SubirCertificadoForm />
      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Credenciales SOL</h2>
        <p className="mb-4 text-sm text-gray-700">
          {credencialSolConfigurada ? (
            <span className="text-green-700">Configuradas.</span>
          ) : (
            <span className="text-red-700">
              No configuradas — sin esto no se puede enviar ningún comprobante a SUNAT.
            </span>
          )}
        </p>
        <RegistrarCredencialSolForm />
      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Credenciales de API SUNAT (para Guías de Remisión)</h2>
        <p className="mb-4 text-sm text-gray-700">
          {credencialApiGreConfigurada ? (
            <span className="text-green-700">Configuradas.</span>
          ) : (
            <span className="text-red-700">No configuradas — sin esto no se pueden enviar Guías de Remisión.</span>
          )}
        </p>
        <RegistrarCredencialApiGreForm />
      </section>
    </div>
  );
}
