export function Cargando() {
  return (
    <div role="status" className="animate-pulse space-y-6">
      <span className="sr-only">Cargando…</span>
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-md bg-linea" />
        <div className="h-4 w-80 max-w-full rounded-md bg-linea" />
      </div>
      <div className="panel h-40" />
      <div className="panel h-72" />
    </div>
  );
}
