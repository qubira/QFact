"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CamposEmisorNuevo } from "@/components/CamposEmisorNuevo";
import { BotonEnviar, Formulario, MensajeForm, SecretoUnico } from "@/components/formulario";
import { Aviso, Campo, Panel } from "@/components/ui";
import { altaClienteAction, type AltaClienteState } from "./actions";

const initialState: AltaClienteState = {};

export function AltaClienteForm() {
  const [state, formAction] = useActionState(altaClienteAction, initialState);

  if (state.resultado) {
    const { email, passwordTemporal } = state.resultado.usuarioAdmin;
    return (
      <div className="max-w-2xl space-y-4">
        <Aviso tono="ok" titulo="Cliente creado">
          Falta que suba su certificado digital y su clave SOL. Lo hace desde su panel, en Emisor.
        </Aviso>
        <SecretoUnico titulo={`Contraseña temporal de ${email}`} valor={passwordTemporal} />
        <Link href="/admin/tenants" className="btn btn-primario">
          Ir a Clientes
        </Link>
      </div>
    );
  }

  return (
    <Formulario accion={formAction} className="space-y-6">
      <Panel titulo="Cuenta">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre comercial">
            <input name="nombreComercial" required className="control" />
          </Campo>
          <Campo etiqueta="Email de contacto">
            <input name="emailContacto" type="email" required className="control" />
          </Campo>
          <Campo etiqueta="Email del administrador" ayuda="Con este entrará al panel. Puede ser el mismo de contacto.">
            <input name="emailUsuarioAdmin" type="email" required className="control" />
          </Campo>
        </div>
      </Panel>
      <Panel titulo="Primer RUC">
        <CamposEmisorNuevo />
      </Panel>
      <MensajeForm error={state.error} />
      <BotonEnviar enviando="Creando…">Crear cliente</BotonEnviar>
    </Formulario>
  );
}
