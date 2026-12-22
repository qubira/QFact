// Decide a dónde ir tras el login. `next` viene de la URL, así que es dato no
// confiable: solo se aceptan rutas internas del panel que le correspondan al rol.
// "//otro.com" y "/\\otro.com" empiezan con "/", pero el navegador los trata
// como otro dominio (open redirect).
export function destinoTrasLogin(next: string, rol: string): string {
  const esPlataforma = rol === "PLATFORM_ADMIN";
  const base = esPlataforma ? "/admin" : "/dashboard";
  const permitido = [base, "/cuenta"].some((ruta) => next === ruta || next.startsWith(`${ruta}/`));
  return permitido && !next.includes("\\") && !next.includes("..") ? next : base;
}
