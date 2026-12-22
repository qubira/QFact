"use client";

import { useActionState } from "react";
import { BotonEnviar, Formulario, MensajeForm } from "@/components/formulario";
import { Campo } from "@/components/ui";
import { cambiarPasswordAction, type CambiarPasswordState } from "./actions";

const initialState: CambiarPasswordState = {};

export function CambiarPasswordForm({ email }: { email: string }) {
  const [state, formAction] = useActionState(cambiarPasswordAction, initialState);

  return (
    <Formulario accion={formAction} className="max-w-sm space-y-4">
      <input type="hidden" autoComplete="username" value={email} readOnly />
      <Campo etiqueta="Contraseña actual">
        <input name="passwordActual" type="password" autoComplete="current-password" required className="control" />
      </Campo>
      <Campo etiqueta="Nueva contraseña" ayuda="Mínimo 8 caracteres.">
        <input
          name="passwordNueva"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className="control"
        />
      </Campo>
      <Campo etiqueta="Repite la nueva contraseña">
        <input
          name="passwordConfirmar"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className="control"
        />
      </Campo>
      <MensajeForm error={state.error} />
      <BotonEnviar enviando="Guardando…">Cambiar contraseña</BotonEnviar>
    </Formulario>
  );
}
