import type { Metadata } from "next";
import { Building2 } from "lucide-react";
import { exigirPlataforma } from "@/lib/auth/plataforma";
import { NOMBRE_AMBIENTE, NOMBRE_HOMOLOGACION, NOMBRE_TIPO } from "@/lib/etiquetas";
import { fechaHora } from "@/lib/formato";
import { listarTodosLosEmisores } from "@/server/tenants/emisores";
import { REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";
import { FormAccion } from "@/components/formulario";
import { Chip, Encabezado, Panel, Vacio } from "@/components/ui";
import { actualizarAmbienteSunatAction, actualizarHomologacionAction } from "./actions";

export const metadata: Metadata = { title: "Emisores" };

const NOMBRE_EVENTO: Record<string, string> = {
  cambio_ambiente_sunat: "Cambio de ambiente",
  actualizacion_datos_emisor: "Datos o régimen actualizados",
};

export default async function EmisoresAdminPage() {
  await exigirPlataforma();
  const emisores = await listarTodosLosEmisores();

  return (
    <>
      <Encabezado
        titulo="Emisores"
        descripcion="Ambiente de SUNAT y homologación de cada RUC. Pasa a Producción solo cuando sus comprobantes estén homologados."
      />

      {emisores.map((emisor) => {
        const enProduccion = emisor.ambienteSunat === "PRODUCCION";
        return (
          <Panel
            key={emisor.id}
            titulo={emisor.razonSocial}
            descripcion={`RUC ${emisor.ruc} · ${REGIMENES_TRIBUTARIOS[emisor.regimenTributario].nombreCorto} · ${emisor.tenant.nombreComercial}`}
            acciones={
              <>
                <Chip tono={enProduccion ? "ok" : "aviso"}>{NOMBRE_AMBIENTE[emisor.ambienteSunat]}</Chip>
                <FormAccion
                  accion={actualizarAmbienteSunatAction.bind(null, emisor.id, enProduccion ? "BETA" : "PRODUCCION")}
                  boton={enProduccion ? "Volver a pruebas" : "Pasar a producción"}
                  enviando="Cambiando…"
                  claseBoton="btn-secundario btn-chico"
                  confirmar={{
                    titulo: enProduccion ? "¿Volver a pruebas?" : "¿Pasar a producción?",
                    mensaje: enProduccion
                      ? `Lo que emita ${emisor.razonSocial} dejará de tener validez tributaria.`
                      : `Los comprobantes de ${emisor.razonSocial} se enviarán a SUNAT con validez tributaria.`,
                    boton: enProduccion ? "Volver a pruebas" : "Pasar a producción",
                    peligro: true,
                  }}
                />
              </>
            }
          >
            <ul className="grid gap-x-10 gap-y-3 lg:grid-cols-2">
              {emisor.homologaciones.map((h) => (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span>{NOMBRE_TIPO[h.tipoComprobante]}</span>
                  <FormAccion
                    key={h.estado}
                    accion={actualizarHomologacionAction.bind(null, emisor.id, h.tipoComprobante)}
                    boton="Guardar"
                    enviando="Guardando…"
                    claseBoton="btn-sutil btn-chico"
                    className="flex items-center gap-1"
                  >
                    <select
                      name="estado"
                      defaultValue={h.estado}
                      aria-label={`Homologación de ${NOMBRE_TIPO[h.tipoComprobante]}`}
                      className="control w-40!"
                    >
                      {Object.entries(NOMBRE_HOMOLOGACION).map(([valor, nombre]) => (
                        <option key={valor} value={valor}>
                          {nombre}
                        </option>
                      ))}
                    </select>
                  </FormAccion>
                </li>
              ))}
            </ul>

            {emisor.eventos.length > 0 && (
              <details className="mt-5 border-t border-linea pt-4">
                <summary className="enlace w-fit">Últimos cambios</summary>
                <ul className="cifra mt-3 space-y-1 text-[0.8125rem] text-tinta-suave">
                  {emisor.eventos.map((evento) => (
                    <li key={evento.id}>
                      {fechaHora(evento.createdAt)} · {NOMBRE_EVENTO[evento.tipo] ?? evento.tipo.replaceAll("_", " ")} ·{" "}
                      {evento.actorEmail}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Panel>
        );
      })}

      {emisores.length === 0 && (
        <Panel sinRelleno>
          <Vacio icono={<Building2 aria-hidden />} titulo="No hay emisores">
            Se crean al dar de alta un cliente.
          </Vacio>
        </Panel>
      )}
    </>
  );
}
