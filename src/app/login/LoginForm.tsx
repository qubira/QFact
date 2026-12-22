"use client";

import { useActionState } from "react";
import { BotonEnviar, Formulario, MensajeForm } from "@/components/formulario";
import { Campo } from "@/components/ui";
import { loginAction, type LoginState } from "./actions";

const initialState: LoginState = {};

export function LoginForm({ next }: { next: string }) {
  const [state, formAction] = useActionState(loginAction, initialState);

  return (
    <Formulario accion={formAction} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <Campo etiqueta="Email">
        <input name="email" type="email" autoComplete="username" required autoFocus className="control" />
      </Campo>
      <Campo etiqueta="Contraseña">
        <input name="password" type="password" autoComplete="current-password" required className="control" />
      </Campo>
      <MensajeForm error={state.error} />
      <BotonEnviar enviando="Ingresando…" className="btn-primario w-full">
        Ingresar
      </BotonEnviar>
    </Formulario>
  );
}
