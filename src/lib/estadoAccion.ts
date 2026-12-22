// Resultado común de las Server Actions que se disparan desde un formulario o
// un botón (ver components/formulario.tsx).
export interface EstadoAccion {
  error?: string;
  ok?: string;
  // Contraseña temporal o API key recién creada: se muestra una sola vez.
  secreto?: { titulo: string; valor: string };
}

export type AccionFormulario = (previo: EstadoAccion, formData: FormData) => Promise<EstadoAccion>;
