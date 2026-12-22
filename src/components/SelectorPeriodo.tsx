import { MESES } from "@/lib/etiquetas";

export function SelectorPeriodo({ anio, mes, anioActual }: { anio: number; mes: number; anioActual: number }) {
  const anios = [...new Set([anio, anioActual, anioActual - 1, anioActual - 2])].sort((a, b) => b - a);
  return (
    <form method="GET" className="flex flex-wrap items-center gap-2">
      <select name="mes" defaultValue={mes} aria-label="Mes" className="control w-auto!">
        {MESES.map((nombre, i) => (
          <option key={nombre} value={i + 1}>
            {nombre}
          </option>
        ))}
      </select>
      <select name="anio" defaultValue={anio} aria-label="Año" className="control w-auto!">
        {anios.map((a) => (
          <option key={a}>{a}</option>
        ))}
      </select>
      <button type="submit" className="btn btn-secundario">
        Ver periodo
      </button>
    </form>
  );
}
