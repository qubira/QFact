"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState, useTransition } from "react";
import { Check, Copy, KeyRound, LoaderCircle } from "lucide-react";
import type { AccionFormulario } from "@/lib/estadoAccion";

const Enviando = createContext(false);

export interface Confirmacion {
  titulo: string;
  mensaje: React.ReactNode;
  boton: string;
  peligro?: boolean;
}

// Formulario para Server Actions. Frente a <form action={...}>:
// - no borra lo escrito cuando la acción devuelve un error (React 19 limpia los
//   campos no controlados al terminar la acción);
// - pide confirmación en un diálogo propio cuando la acción es irreversible;
// - `exito` limpia el formulario cuando cambia a un valor nuevo.
export function Formulario({
  accion,
  confirmar,
  exito,
  className,
  children,
}: {
  accion: (formData: FormData) => void | Promise<void>;
  confirmar?: Confirmacion | ((formData: FormData) => Confirmacion | null);
  exito?: unknown;
  className?: string;
  children: React.ReactNode;
}) {
  const formulario = useRef<HTMLFormElement>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const [pendiente, iniciar] = useTransition();
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null);

  useEffect(() => {
    if (exito) formulario.current?.reset();
  }, [exito]);

  function enviar() {
    dialogo.current?.close();
    const datos = new FormData(formulario.current!);
    iniciar(async () => {
      await accion(datos);
    });
  }

  function alEnviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (pendiente) return;
    const pedir = typeof confirmar === "function" ? confirmar(new FormData(evento.currentTarget)) : confirmar;
    if (pedir) {
      setConfirmacion(pedir);
      dialogo.current?.showModal();
    } else {
      enviar();
    }
  }

  return (
    <Enviando.Provider value={pendiente}>
      <form ref={formulario} onSubmit={alEnviar} className={className}>
        {children}
      </form>
      {confirmar && (
        <dialog ref={dialogo} className="modal">
          <h2 className="text-lg font-bold">{confirmacion?.titulo}</h2>
          <div className="mt-2 text-tinta-suave">{confirmacion?.mensaje}</div>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-secundario" onClick={() => dialogo.current?.close()}>
              Cancelar
            </button>
            <button
              type="button"
              className={`btn ${confirmacion?.peligro ? "btn-peligro-lleno" : "btn-primario"}`}
              onClick={enviar}
            >
              {confirmacion?.boton}
            </button>
          </div>
        </dialog>
      )}
    </Enviando.Provider>
  );
}

export function BotonEnviar({
  children,
  enviando,
  className = "btn-primario",
  disabled = false,
}: {
  children: React.ReactNode;
  enviando: string;
  className?: string;
  disabled?: boolean;
}) {
  const pendiente = useContext(Enviando);
  return (
    <button type="submit" disabled={disabled || pendiente} aria-busy={pendiente} className={`btn ${className}`}>
      {pendiente ? (
        <>
          <LoaderCircle aria-hidden className="animate-spin" />
          {enviando}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function MensajeForm({ error, ok }: { error?: string; ok?: string | false }) {
  if (error) {
    return (
      <p role="alert" className="rounded-lg bg-error-fondo px-3 py-2 text-sm font-medium text-error">
        {error}
      </p>
    );
  }
  if (ok) {
    return (
      <p role="status" className="rounded-lg bg-ok-fondo px-3 py-2 text-sm font-medium text-ok">
        {ok}
      </p>
    );
  }
  return null;
}

// Contraseña temporal o API key: se muestra una sola vez.
export function SecretoUnico({ titulo, valor }: { titulo: string; valor: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso de portapapeles: el valor queda visible para copiarlo a mano.
    }
  }

  return (
    <div role="status" className="rounded-lg border border-aviso/25 bg-aviso-fondo p-4 text-left">
      <p className="flex items-center gap-2 font-semibold text-aviso">
        <KeyRound aria-hidden className="size-4 shrink-0" />
        {titulo}
      </p>
      <p className="mt-0.5 text-[0.8125rem]">Cópiala ahora. No se vuelve a mostrar.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded-md bg-papel px-3 py-2 font-mono text-[0.8125rem]">{valor}</code>
        <button type="button" onClick={copiar} className="btn btn-secundario btn-chico">
          {copiado ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copiado ? "Copiada" : "Copiar"}
        </button>
      </div>
    </div>
  );
}

// Formulario completo para una Server Action que devuelve EstadoAccion. Los
// campos van como hijos; una acción sin campos se ve como un simple botón.
export function FormAccion({
  accion,
  boton,
  enviando,
  claseBoton = "btn-primario",
  className,
  confirmar,
  limpiar = false,
  children,
}: {
  accion: AccionFormulario;
  boton: React.ReactNode;
  enviando: string;
  claseBoton?: string;
  className?: string;
  confirmar?: Confirmacion;
  limpiar?: boolean;
  children?: React.ReactNode;
}) {
  const [estado, ejecutar] = useActionState(accion, {});
  const salioBien = Boolean(estado.ok || estado.secreto);

  return (
    // gap y no space-y: el <dialog> cerrado no debe dejar margen bajo el botón.
    <div className="flex flex-col gap-3">
      <Formulario
        accion={ejecutar}
        confirmar={confirmar}
        exito={limpiar && salioBien ? estado : undefined}
        className={className}
      >
        {children}
        <BotonEnviar enviando={enviando} className={claseBoton}>
          {boton}
        </BotonEnviar>
      </Formulario>
      <MensajeForm error={estado.error} ok={estado.ok} />
      {estado.secreto && <SecretoUnico key={estado.secreto.valor} {...estado.secreto} />}
    </div>
  );
}
