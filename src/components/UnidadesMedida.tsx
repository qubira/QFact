// Códigos más usados del catálogo 03. Se sugieren, pero se puede escribir otro.
const UNIDADES = [
  ["NIU", "Unidad"],
  ["ZZ", "Servicio"],
  ["KGM", "Kilogramo"],
  ["GRM", "Gramo"],
  ["TNE", "Tonelada"],
  ["LTR", "Litro"],
  ["GLL", "Galón"],
  ["MTR", "Metro"],
  ["MTK", "Metro cuadrado"],
  ["MTQ", "Metro cúbico"],
  ["BX", "Caja"],
  ["PK", "Paquete"],
  ["BG", "Bolsa"],
  ["SET", "Juego"],
  ["DZN", "Docena"],
  ["HUR", "Hora"],
  ["DAY", "Día"],
];

export function UnidadesMedida() {
  return (
    <datalist id="unidades-medida">
      {UNIDADES.map(([codigo, nombre]) => (
        <option key={codigo} value={codigo}>
          {nombre}
        </option>
      ))}
    </datalist>
  );
}
