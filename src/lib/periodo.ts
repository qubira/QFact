import type { AnioMes } from "./fechaPeru";

// ?anio=&mes= de la URL. Lo que no sea un periodo real cae al mes actual.
export function leerPeriodo(params: { anio?: string | null; mes?: string | null }, actual: AnioMes): AnioMes {
  const anio = Number(params.anio);
  const mes = Number(params.mes);
  return {
    anio: Number.isInteger(anio) && anio >= 2000 && anio <= 2100 ? anio : actual.anio,
    mes: Number.isInteger(mes) && mes >= 1 && mes <= 12 ? mes : actual.mes,
  };
}
