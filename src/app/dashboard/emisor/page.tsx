import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { listarHomologaciones, listarSeries, tieneCredencialSol, tieneCredencialApiGre } from "@/server/tenants/emisores";
import { obtenerInfoCertificadoActivo } from "@/server/tenants/certificados";
import {
  esRuc10,
  etiquetaTipoContribuyente,
  extraerDniDeRuc10,
  validarDigitoVerificadorRuc,
} from "@/server/sunat/ruc";
import { REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";
import { EstadoHomologacionBadge } from "./EstadoHomologacionBadge";
import { SubirCertificadoForm } from "./SubirCertificadoForm";
import { RegistrarCredencialSolForm } from "./RegistrarCredencialSolForm";
import { RegistrarCredencialApiGreForm } from "./RegistrarCredencialApiGreForm";
import { CrearSerieForm } from "./CrearSerieForm";
import { ToggleSerieActivaButton } from "./ToggleSerieActivaButton";
import { EditarEmisorForm } from "./EditarEmisorForm";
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
  const ruc10 = esRuc10(emisor.ruc);
  const dniTitular = extraerDniDeRuc10(emisor.ruc);
  const rucDigitoOk = validarDigitoVerificadorRuc(emisor.ruc);
  const infoRegimen = REGIMENES_TRIBUTARIOS[emisor.regimenTributario];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Emisor y Régimen Tributario</h1>
        <p className="text-sm text-gray-500">
          {emisor.razonSocial} — RUC {emisor.ruc} ({etiquetaTipoContribuyente(emisor.ruc)})
        </p>
      </div>

      <CertificadoVencimientoBanner emisorId={emisor.id} />

      <section className="rounded-lg border border-gray-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-gray-900">Datos fiscales y régimen tributario</h2>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 font-medium text-gray-800">
              {infoRegimen.nombreCorto}
            </span>
            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-gray-700">
              Ambiente {emisor.ambienteSunat}
            </span>
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-xs text-gray-600 sm:grid-cols-3">
          <div>
            <dt className="text-gray-400">RUC</dt>
            <dd className="font-medium text-gray-900">
              {emisor.ruc}{" "}
              {rucDigitoOk ? (
                <span className="text-green-700">(válido)</span>
              ) : (
                <span className="text-amber-700">(dígito verificador no estándar)</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-gray-400">Tipo de contribuyente</dt>
            <dd className="font-medium text-gray-900">{etiquetaTipoContribuyente(emisor.ruc)}</dd>
          </div>
          {dniTitular && (
            <div>
              <dt className="text-gray-400">DNI asociado al RUC 10</dt>
              <dd className="font-medium text-gray-900">{dniTitular}</dd>
            </div>
          )}
        </dl>

        <EditarEmisorForm
          ruc={emisor.ruc}
          esRuc10={ruc10}
          razonSocial={emisor.razonSocial}
          nombreComercial={emisor.nombreComercial}
          ubigeo={emisor.ubigeo}
          direccion={emisor.direccion}
          regimenTributario={emisor.regimenTributario}
          categoriaNrus={emisor.categoriaNrus}
          coeficienteRenta={emisor.coeficienteRenta ? emisor.coeficienteRenta.toString() : null}
        />
      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Series</h2>
        <ul className="mb-4 space-y-1 text-sm text-gray-700">
          {series.map((serie) => (
            <li key={serie.id} className="flex items-center gap-2">
              <span>
                {serie.tipoComprobante}: <strong>{serie.serie}</strong> — correlativo actual {serie.correlativoActual}
                {!serie.activo && " (inactiva)"}
              </span>
              <ToggleSerieActivaButton id={serie.id} activo={serie.activo} />
            </li>
          ))}
        </ul>
        <CrearSerieForm regimenTributario={emisor.regimenTributario} />
      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Homologación (Beta → Producción)</h2>
        <ul className="space-y-2 text-sm text-gray-700">
          {homologaciones.map((homologacion) => (
            <li key={homologacion.id} className="flex items-center gap-2">
              <span className="w-44">{homologacion.tipoComprobante}</span>
              <EstadoHomologacionBadge estado={homologacion.estado} />
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-gray-900">Certificado digital (.pfx)</h2>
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
