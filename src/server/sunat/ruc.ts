// Validación y utilidades de RUC peruano (SUNAT).
// En el Perú, el RUC tiene 11 dígitos:
// - 10xxxxxxxxx: Persona Natural (con o sin negocio — los 8 dígitos centrales son el DNI)
// - 15/16/17: Otros contribuyentes (sucesiones indivisas, extranjeros, etc.)
// - 20xxxxxxxxx: Persona Jurídica (S.A.C., E.I.R.L., S.R.L., etc.)

const FACTORES_MODULO_11 = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2] as const;
const PREFIJOS_VALIDOS = new Set(["10", "15", "16", "17", "20"]);

export type TipoContribuyenteRuc = "RUC_10" | "RUC_20" | "OTRO";

export function esFormatoRucValido(ruc: string): boolean {
  return /^\d{11}$/.test(ruc);
}

export function esRuc10(ruc: string): boolean {
  return /^10\d{9}$/.test(ruc);
}

export function esRuc20(ruc: string): boolean {
  return /^20\d{9}$/.test(ruc);
}

export function tipoContribuyenteDesdeRuc(ruc: string): TipoContribuyenteRuc {
  if (esRuc10(ruc)) return "RUC_10";
  if (esRuc20(ruc)) return "RUC_20";
  return "OTRO";
}

export function etiquetaTipoContribuyente(ruc: string): string {
  if (esRuc10(ruc)) return "RUC 10 — Persona Natural con Negocio";
  if (esRuc20(ruc)) return "RUC 20 — Persona Jurídica";
  return "Contribuyente";
}

// Para RUC 10, los dígitos 3 al 10 corresponden al DNI del titular.
export function extraerDniDeRuc10(ruc: string): string | null {
  if (!esRuc10(ruc)) return null;
  return ruc.slice(2, 10);
}

// Algoritmo oficial SUNAT (Módulo 11) para el 11° dígito verificador.
export function validarDigitoVerificadorRuc(ruc: string): boolean {
  if (!esFormatoRucValido(ruc)) return false;
  if (!PREFIJOS_VALIDOS.has(ruc.slice(0, 2))) return false;

  let suma = 0;
  for (let i = 0; i < 10; i++) {
    suma += Number(ruc[i]) * FACTORES_MODULO_11[i];
  }

  const resto = suma % 11;
  const complemento = 11 - resto;
  const digitoEsperado = complemento === 10 ? 0 : complemento === 11 ? 1 : complemento;

  return Number(ruc[10]) === digitoEsperado;
}
