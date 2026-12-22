"use client";

import { useTransition } from "react";
import { seleccionarEmisorAction } from "./actions";

interface EmisorOpcion {
  id: string;
  ruc: string;
  razonSocial: string;
}

export function EmisorSelector({
  emisores,
  actual,
}: {
  emisores: EmisorOpcion[];
  actual: EmisorOpcion & { regimen: string; enProduccion: boolean };
}) {
  const [cambiando, iniciar] = useTransition();

  function cambiar(emisorId: string) {
    const datos = new FormData();
    datos.set("emisorId", emisorId);
    iniciar(() => seleccionarEmisorAction(datos));
  }

  return (
    <div className="rounded-lg bg-white/8 px-3 py-3">
      {emisores.length > 1 ? (
        <select
          aria-label="Emisor con el que trabajas"
          value={actual.id}
          disabled={cambiando}
          onChange={(e) => cambiar(e.target.value)}
          className="w-full text-ellipsis rounded-md bg-marca-800 px-2 py-1.5 font-semibold text-white disabled:opacity-60"
        >
          {emisores.map((emisor) => (
            <option key={emisor.id} value={emisor.id}>
              {emisor.razonSocial} · {emisor.ruc}
            </option>
          ))}
        </select>
      ) : (
        <p className="line-clamp-2 font-semibold leading-snug text-white">{actual.razonSocial}</p>
      )}
      <p className="cifra mt-1 text-xs text-marca-200">
        RUC {actual.ruc} · {actual.regimen}
      </p>
      <p className="mt-2 flex items-center gap-1.5 text-xs font-medium">
        <span aria-hidden className={`size-2 rounded-full ${actual.enProduccion ? "bg-emerald-400" : "bg-aji-400"}`} />
        {actual.enProduccion ? "Producción" : "Ambiente de pruebas"}
      </p>
    </div>
  );
}
