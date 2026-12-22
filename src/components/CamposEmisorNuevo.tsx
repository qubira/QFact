"use client";

import { useState } from "react";
import { CamposRegimen } from "./CamposRegimen";
import { Campo } from "./ui";

export function CamposEmisorNuevo() {
  const [ruc, setRuc] = useState("");
  const ayuda = ruc.startsWith("10")
    ? "Persona natural con negocio."
    : ruc.startsWith("20")
      ? "Persona jurídica."
      : ruc.length >= 2
        ? "Revisa el inicio: suele ser 10 o 20."
        : "11 dígitos.";

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo etiqueta="RUC" ayuda={ayuda}>
        <input
          name="ruc"
          value={ruc}
          onChange={(e) => setRuc(e.target.value.replace(/\D/g, "").slice(0, 11))}
          required
          pattern="\d{11}"
          title="11 dígitos"
          inputMode="numeric"
          autoComplete="off"
          className="control cifra"
        />
      </Campo>
      <Campo etiqueta="Razón social o apellidos y nombres">
        <input name="razonSocial" required className="control" />
      </Campo>
      <CamposRegimen permiteNrus={ruc.length < 2 || ruc.startsWith("10")} />
      <Campo etiqueta="Nombre comercial (opcional)">
        <input name="nombreComercialEmisor" className="control" />
      </Campo>
      <Campo etiqueta="Domicilio fiscal">
        <input name="direccion" required className="control" />
      </Campo>
      <Campo etiqueta="Ubigeo">
        <input
          name="ubigeo"
          required
          pattern="\d{6}"
          maxLength={6}
          inputMode="numeric"
          title="6 dígitos, por ejemplo 150101"
          placeholder="150101"
          className="control cifra"
        />
      </Campo>
    </div>
  );
}
