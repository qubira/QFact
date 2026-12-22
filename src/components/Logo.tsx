// La Q es un patrón de búsqueda de QR (el que lleva todo comprobante impreso) con su cola.
export function Simbolo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden className={className}>
      <rect x="4.5" y="4.5" width="20" height="20" rx="4" stroke="currentColor" strokeWidth="3.5" />
      <rect x="10.5" y="10.5" width="8" height="8" rx="1.5" fill="currentColor" />
      <path d="m20 20 8 8" stroke="var(--color-aji-400)" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-white">
      <Simbolo />
      <span className="text-lg font-bold tracking-tight">QubiraFact</span>
    </span>
  );
}
