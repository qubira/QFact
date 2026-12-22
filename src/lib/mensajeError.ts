import { ZodError } from "zod";

const ID_INTERNO = /\s?\bc[a-z0-9]{24}\b/g;

// Mensaje apto para mostrar en pantalla. Los errores de validación y de
// negocio ya vienen redactados; los de Prisma traen detalles internos de la
// base que al usuario no le sirven, así que se registran y se reemplazan.
export function mensajeError(error: unknown, porDefecto: string): string {
  if (error instanceof ZodError) {
    return error.issues[0]?.message ?? porDefecto;
  }
  if (error instanceof Error && !error.name.startsWith("Prisma")) {
    if (error.message === "fetch failed") {
      return "No se pudo conectar con SUNAT. Revisa tu conexión e inténtalo otra vez.";
    }
    return error.message.replace(ID_INTERNO, "");
  }
  console.error(porDefecto, error);
  return porDefecto;
}
