import { formatearFechaPeru, formatearHoraPeru } from "./fechaPeru";

const numero = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Perú usa coma para miles y punto para decimales, igual que en-US.
export function monto(valor: number | string | { toString(): string }, moneda = "PEN"): string {
  const n = Number(valor.toString());
  const simbolo = moneda === "PEN" ? "S/" : moneda === "USD" ? "US$" : moneda;
  return `${n < 0 ? "−" : ""}${simbolo} ${numero.format(Math.abs(n))}`;
}

// "2026-08-07" → "07/08/2026"
export function fechaIsoCorta(iso: string): string {
  return iso.split("-").reverse().join("/");
}

export function fecha(valor: Date): string {
  return fechaIsoCorta(formatearFechaPeru(valor));
}

export function fechaHora(valor: Date): string {
  return `${fecha(valor)} ${formatearHoraPeru(valor).slice(0, 5)}`;
}
