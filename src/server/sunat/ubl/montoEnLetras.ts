// Conversión de monto a letras, exigida por SUNAT en cbc:Note
// (languageLocaleID="1000") de Factura/Boleta/Notas. Cubre montos hasta
// 999,999,999 — más que suficiente para el rango real de un comprobante.

const UNIDADES = ["", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE"];
const DECENAS = ["", "", "", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
const CENTENAS = [
  "",
  "CIENTO",
  "DOSCIENTOS",
  "TRESCIENTOS",
  "CUATROCIENTOS",
  "QUINIENTOS",
  "SEISCIENTOS",
  "SETECIENTOS",
  "OCHOCIENTOS",
  "NOVECIENTOS",
];
const ESPECIALES: Record<number, string> = {
  10: "DIEZ",
  11: "ONCE",
  12: "DOCE",
  13: "TRECE",
  14: "CATORCE",
  15: "QUINCE",
  16: "DIECISEIS",
  17: "DIECISIETE",
  18: "DIECIOCHO",
  19: "DIECINUEVE",
  20: "VEINTE",
  21: "VEINTIUNO",
  22: "VEINTIDOS",
  23: "VEINTITRES",
  24: "VEINTICUATRO",
  25: "VEINTICINCO",
  26: "VEINTISEIS",
  27: "VEINTISIETE",
  28: "VEINTIOCHO",
  29: "VEINTINUEVE",
};

const NOMBRE_MONEDA: Record<string, string> = {
  PEN: "SOLES",
  USD: "DOLARES AMERICANOS",
  EUR: "EUROS",
};

function convertirGrupo(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "CIEN";

  const centena = Math.floor(n / 100);
  const resto = n % 100;
  const partes: string[] = [];

  if (centena > 0) partes.push(CENTENAS[centena]);

  if (resto > 0) {
    if (resto < 10) {
      partes.push(UNIDADES[resto]);
    } else if (resto <= 29) {
      partes.push(ESPECIALES[resto]);
    } else {
      const decena = Math.floor(resto / 10);
      const unidad = resto % 10;
      partes.push(unidad === 0 ? DECENAS[decena] : `${DECENAS[decena]} Y ${UNIDADES[unidad]}`);
    }
  }

  return partes.join(" ");
}

function convertirEntero(n: number): string {
  if (n === 0) return "CERO";

  const millones = Math.floor(n / 1_000_000);
  const restoMillones = n % 1_000_000;
  const miles = Math.floor(restoMillones / 1000);
  const restoMiles = restoMillones % 1000;

  const partes: string[] = [];

  if (millones > 0) {
    partes.push(millones === 1 ? "UN MILLON" : `${convertirGrupo(millones)} MILLONES`);
  }
  if (miles > 0) {
    partes.push(miles === 1 ? "MIL" : `${convertirGrupo(miles)} MIL`);
  }
  if (restoMiles > 0) {
    partes.push(convertirGrupo(restoMiles));
  }

  return partes.join(" ");
}

// Formato exigido: "ENTERO EN LETRAS CON DD/100 MONEDA"
export function montoEnLetras(monto: number, moneda: string): string {
  const entero = Math.trunc(monto);
  const centavos = Math.round((monto - entero) * 100);
  const nombreMoneda = NOMBRE_MONEDA[moneda] ?? moneda;
  return `${convertirEntero(entero)} CON ${centavos.toString().padStart(2, "0")}/100 ${nombreMoneda}`;
}
