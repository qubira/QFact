"use client";

import { useState } from "react";
import { RegimenTributario } from "@/generated/prisma/enums";
import { LISTA_REGIMENES, REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";
import { Campo } from "./ui";

// Régimen + los datos que dependen de él. NRUS solo existe para RUC 10.
export function CamposRegimen({
  permiteNrus,
  inicial = RegimenTributario.RMT,
  categoriaNrus,
  coeficienteRenta,
}: {
  permiteNrus: boolean;
  inicial?: RegimenTributario;
  categoriaNrus?: number | null;
  coeficienteRenta?: string | null;
}) {
  const [elegido, setElegido] = useState<RegimenTributario>(inicial);
  const regimen = elegido === RegimenTributario.NRUS && !permiteNrus ? RegimenTributario.RMT : elegido;
  const info = REGIMENES_TRIBUTARIOS[regimen];

  return (
    <>
      <Campo etiqueta="Régimen tributario" ayuda={`${info.resumenTributos} ${info.notaDeclaracionAnual}`}>
        <select
          name="regimenTributario"
          value={regimen}
          onChange={(e) => setElegido(e.target.value as RegimenTributario)}
          className="control"
        >
          {LISTA_REGIMENES.map((r) => (
            <option key={r.codigo} value={r.codigo} disabled={r.soloRuc10 && !permiteNrus}>
              {r.nombre}
              {r.soloRuc10 && !permiteNrus ? ", solo RUC 10" : ""}
            </option>
          ))}
        </select>
      </Campo>
      {regimen === RegimenTributario.NRUS && (
        <Campo etiqueta="Categoría NRUS">
          <select name="categoriaNrus" defaultValue={String(categoriaNrus ?? 1)} className="control">
            <option value="1">Categoría 1: hasta S/ 5,000 al mes, cuota S/ 20</option>
            <option value="2">Categoría 2: hasta S/ 8,000 al mes, cuota S/ 50</option>
          </select>
        </Campo>
      )}
      {(regimen === RegimenTributario.RMT || regimen === RegimenTributario.RG) && (
        <Campo etiqueta="Coeficiente de pago a cuenta (opcional)" ayuda="Déjalo vacío para usar la tasa legal: 1% o 1.5%.">
          <input
            name="coeficienteRenta"
            type="number"
            step="0.0001"
            min="0"
            max="1"
            defaultValue={coeficienteRenta ?? ""}
            placeholder="Ej. 0.0150"
            className="control"
          />
        </Campo>
      )}
    </>
  );
}
