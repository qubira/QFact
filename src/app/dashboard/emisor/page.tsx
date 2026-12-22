import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CircleCheck, CircleDashed } from "lucide-react";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { puedeEscribir } from "@/lib/auth/permisos";
import { NOMBRE_AMBIENTE, NOMBRE_TIPO } from "@/lib/etiquetas";
import { fecha } from "@/lib/formato";
import { listarHomologaciones, listarSeries, tieneCredencialSol, tieneCredencialApiGre } from "@/server/tenants/emisores";
import { obtenerInfoCertificadoActivo } from "@/server/tenants/certificados";
import { esRuc10, etiquetaTipoContribuyente, extraerDniDeRuc10, validarDigitoVerificadorRuc } from "@/server/sunat/ruc";
import { REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";
import { CamposRegimen } from "@/components/CamposRegimen";
import { FormAccion } from "@/components/formulario";
import { Campo, Chip, Dato, Encabezado, HomologacionChip, Panel, SinEmisor, Tabla } from "@/components/ui";
import { CertificadoVencimientoBanner } from "../CertificadoVencimientoBanner";
import {
  actualizarDatosEmisorAction,
  alternarSerieActivaAction,
  crearSerieAction,
  registrarCredencialApiGreAction,
  registrarCredencialSolAction,
  subirCertificadoAction,
} from "./actions";

export const metadata: Metadata = { title: "Emisor" };

export default async function EmisorPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion?.tenantId) {
    redirect("/login");
  }
  const emisor = await obtenerEmisorActual(sesion.tenantId);
  if (!emisor) return <SinEmisor />;

  const [homologaciones, series, certificado, tieneSol, tieneApiGre] = await Promise.all([
    listarHomologaciones(emisor.id),
    listarSeries(emisor.id),
    obtenerInfoCertificadoActivo(emisor.id),
    tieneCredencialSol(emisor.id),
    tieneCredencialApiGre(emisor.id),
  ]);

  const editable = puedeEscribir(sesion.rol);
  // eslint-disable-next-line react-hooks/purity -- Server Component: se evalúa una vez por petición.
  const certificadoVigente = certificado ? certificado.fechaVencimiento.getTime() > Date.now() : false;
  const regimen = REGIMENES_TRIBUTARIOS[emisor.regimenTributario];
  const esNrus = emisor.regimenTributario === "NRUS";
  const dni = extraerDniDeRuc10(emisor.ruc);

  return (
    <>
      <Encabezado
        titulo="Emisor"
        descripcion="Los datos con los que emites y los permisos que SUNAT necesita para recibir tus comprobantes."
      />
      <CertificadoVencimientoBanner emisorId={emisor.id} />

      <ul className="panel grid divide-y divide-linea sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <Requisito listo={certificadoVigente} href="#certificado" titulo="Certificado digital">
          {certificado ? `${certificadoVigente ? "Vence" : "Venció"} el ${fecha(certificado.fechaVencimiento)}` : "Falta subirlo"}
        </Requisito>
        <Requisito listo={tieneSol} href="#sol" titulo="Clave SOL">
          {tieneSol ? "Registrada" : "Falta registrarla"}
        </Requisito>
        <Requisito listo={tieneApiGre} href="#api-guias" titulo="API de guías">
          {tieneApiGre ? "Registrada" : "Solo si emites guías de remisión"}
        </Requisito>
      </ul>

      <Panel titulo="Datos fiscales">
        <dl className="mb-6 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <Dato etiqueta="RUC">
            <span className="cifra">{emisor.ruc}</span>
            {!validarDigitoVerificadorRuc(emisor.ruc) && (
              <span className="block font-normal text-aviso">El dígito verificador no coincide</span>
            )}
          </Dato>
          <Dato etiqueta="Contribuyente">
            {etiquetaTipoContribuyente(emisor.ruc)}
            {dni && <span className="cifra block font-normal text-tinta-suave">DNI {dni}</span>}
          </Dato>
          <Dato etiqueta="Régimen">{regimen.nombreCorto}</Dato>
          <Dato etiqueta="Ambiente de SUNAT">{NOMBRE_AMBIENTE[emisor.ambienteSunat]}</Dato>
        </dl>

        {editable ? (
          <FormAccion
            key={emisor.id}
            accion={actualizarDatosEmisorAction}
            boton="Guardar datos"
            enviando="Guardando…"
            className="space-y-5"
          >
            <div className="grid gap-4 border-t border-linea pt-6 sm:grid-cols-2">
              <Campo etiqueta="Razón social">
                <input name="razonSocial" defaultValue={emisor.razonSocial} required className="control" />
              </Campo>
              <Campo etiqueta="Nombre comercial (opcional)">
                <input name="nombreComercial" defaultValue={emisor.nombreComercial ?? ""} className="control" />
              </Campo>
              <Campo etiqueta="Domicilio fiscal">
                <input name="direccion" defaultValue={emisor.direccion} required className="control" />
              </Campo>
              <Campo etiqueta="Ubigeo">
                <input
                  name="ubigeo"
                  defaultValue={emisor.ubigeo}
                  required
                  pattern="\d{6}"
                  maxLength={6}
                  inputMode="numeric"
                  title="6 dígitos, por ejemplo 150101"
                  className="control"
                />
              </Campo>
              <CamposRegimen
                permiteNrus={esRuc10(emisor.ruc)}
                inicial={emisor.regimenTributario}
                categoriaNrus={emisor.categoriaNrus}
                coeficienteRenta={emisor.coeficienteRenta?.toString()}
              />
            </div>
          </FormAccion>
        ) : (
          <dl className="grid gap-4 border-t border-linea pt-6 sm:grid-cols-2">
            <Dato etiqueta="Razón social">{emisor.razonSocial}</Dato>
            <Dato etiqueta="Domicilio fiscal">
              {emisor.direccion} ({emisor.ubigeo})
            </Dato>
          </dl>
        )}
      </Panel>

      {editable && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Panel
            id="certificado"
            titulo="Certificado digital"
            descripcion="Firma cada comprobante. Leemos la vigencia del propio archivo."
          >
            {certificado && (
              <dl className="mb-5 grid grid-cols-2 gap-4">
                <Dato etiqueta="Emitido por">{certificado.entidadCertificadora}</Dato>
                <Dato etiqueta="Vigente hasta">{fecha(certificado.fechaVencimiento)}</Dato>
              </dl>
            )}
            <FormAccion
              key={emisor.id}
              accion={subirCertificadoAction}
              boton={certificado ? "Reemplazar certificado" : "Subir certificado"}
              enviando="Subiendo…"
              claseBoton={certificado ? "btn-secundario" : "btn-primario"}
              className="space-y-4"
              limpiar
            >
              <Campo etiqueta="Archivo .pfx o .p12">
                <input type="file" name="pfx" accept=".pfx,.p12" required className="control" />
              </Campo>
              <Campo etiqueta="Contraseña del certificado">
                <input type="password" name="password" autoComplete="off" required className="control" />
              </Campo>
            </FormAccion>
          </Panel>

          <div className="space-y-6">
            <Panel
              id="sol"
              titulo="Clave SOL"
              descripcion="Usa un usuario secundario con permiso para enviar comprobantes, no tu clave principal."
            >
              <FormAccion
                key={emisor.id}
                accion={registrarCredencialSolAction}
                boton={tieneSol ? "Reemplazar clave SOL" : "Guardar clave SOL"}
                enviando="Guardando…"
                claseBoton={tieneSol ? "btn-secundario" : "btn-primario"}
                className="space-y-4"
                limpiar
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo etiqueta="Usuario SOL">
                    <input name="usuarioSol" autoComplete="off" required className="control" />
                  </Campo>
                  <Campo etiqueta="Clave SOL">
                    <input type="password" name="claveSol" autoComplete="off" required className="control" />
                  </Campo>
                </div>
              </FormAccion>
            </Panel>

            <Panel
              id="api-guias"
              titulo="API de guías de remisión"
              descripcion="Se genera en el menú SOL de SUNAT, opción Credenciales de API SUNAT."
            >
              <FormAccion
                key={emisor.id}
                accion={registrarCredencialApiGreAction}
                boton={tieneApiGre ? "Reemplazar credenciales" : "Guardar credenciales"}
                enviando="Guardando…"
                claseBoton={tieneApiGre ? "btn-secundario" : "btn-primario"}
                className="space-y-4"
                limpiar
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo etiqueta="ID (client_id)">
                    <input name="clientId" autoComplete="off" required className="control" />
                  </Campo>
                  <Campo etiqueta="Clave (client_secret)">
                    <input type="password" name="clientSecret" autoComplete="off" required className="control" />
                  </Campo>
                </div>
              </FormAccion>
            </Panel>
          </div>
        </div>
      )}

      <Panel id="series" titulo="Series" sinRelleno>
        <Tabla etiqueta="Series del emisor">
          <thead>
            <tr>
              <th>Serie</th>
              <th>Comprobante</th>
              <th className="num">Último número</th>
              <th>Estado</th>
              {editable && <th>
<span className="sr-only">Acciones</span>
</th>}
            </tr>
          </thead>
          <tbody>
            {series.map((serie) => (
              <tr key={serie.id}>
                <td className="cifra font-semibold">{serie.serie}</td>
                <td>{NOMBRE_TIPO[serie.tipoComprobante]}</td>
                <td className="num">{serie.correlativoActual}</td>
                <td>
                  <Chip tono={serie.activo ? "ok" : "neutro"}>{serie.activo ? "Activa" : "Inactiva"}</Chip>
                </td>
                {editable && (
                  <td className="text-right">
                    <FormAccion
                      accion={alternarSerieActivaAction.bind(null, serie.id, !serie.activo)}
                      boton={serie.activo ? "Desactivar" : "Activar"}
                      enviando="Guardando…"
                      claseBoton="btn-sutil btn-chico"
                    />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </Tabla>
        {editable && (
          <div className="border-t border-linea p-5">
            <FormAccion
              accion={crearSerieAction}
              boton="Crear serie"
              enviando="Creando…"
              claseBoton="btn-secundario"
              className="flex flex-wrap items-end gap-3"
              limpiar
            >
              <Campo etiqueta="Nueva serie para">
                <select name="tipoComprobante" defaultValue={esNrus ? "BOLETA" : "FACTURA"} className="control">
                  {!esNrus && <option value="FACTURA">Factura (F…)</option>}
                  <option value="BOLETA">Boleta (B…)</option>
                  <option value="NOTA_CREDITO">Nota de crédito ({esNrus ? "B…" : "F… o B…"})</option>
                  <option value="NOTA_DEBITO">Nota de débito ({esNrus ? "B…" : "F… o B…"})</option>
                  <option value="GUIA_REMISION_REMITENTE">Guía de remisión (T…)</option>
                </select>
              </Campo>
              <Campo etiqueta="Código" className="w-32">
                <input
                  name="serie"
                  required
                  minLength={4}
                  maxLength={4}
                  autoComplete="off"
                  placeholder={esNrus ? "B002" : "F002"}
                  className="control uppercase placeholder:normal-case"
                />
              </Campo>
            </FormAccion>
          </div>
        )}
      </Panel>

      <Panel
        titulo="Homologación"
        descripcion="Cada tipo debe estar homologado para emitirlo en producción. Lo gestiona QUBIRA."
      >
        <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {homologaciones.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-3">
              {NOMBRE_TIPO[h.tipoComprobante]}
              <HomologacionChip estado={h.estado} />
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}

function Requisito({
  listo,
  href,
  titulo,
  children,
}: {
  listo: boolean;
  href: string;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <li>
      <a href={href} className="flex h-full items-center gap-3 px-5 py-4 transition-colors hover:bg-marca-50">
        {listo ? (
          <CircleCheck aria-label="Listo" className="size-6 shrink-0 text-ok" />
        ) : (
          <CircleDashed aria-label="Pendiente" className="size-6 shrink-0 text-aviso" />
        )}
        <span>
          <span className="block font-semibold">{titulo}</span>
          <span className="cifra text-[0.8125rem] text-tinta-suave">{children}</span>
        </span>
      </a>
    </li>
  );
}
