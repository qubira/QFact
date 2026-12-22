"use client";

import { useEffect } from "react";
import { RotateCw, TriangleAlert } from "lucide-react";
import { Vacio } from "./ui";

export function PantallaError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="panel">
      <Vacio
        icono={<TriangleAlert aria-hidden />}
        titulo="Algo falló al cargar esta sección"
        accion={
          <button type="button" onClick={() => retry()} className="btn btn-primario">
            <RotateCw aria-hidden />
            Reintentar
          </button>
        }
      >
        Tus comprobantes están a salvo. Si el problema sigue, avisa a QUBIRA
        {error.digest ? ` con el código ${error.digest}` : ""}.
      </Vacio>
    </div>
  );
}
