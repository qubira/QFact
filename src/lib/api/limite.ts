// ?limit= de los listados: entre 1 y 100, 20 si falta o no es un número.
export function leerLimite(url: string): number {
  const valor = Math.trunc(Number(new URL(url).searchParams.get("limit") ?? 20));
  return Number.isFinite(valor) ? Math.min(Math.max(valor, 1), 100) : 20;
}
