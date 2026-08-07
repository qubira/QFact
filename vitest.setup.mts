// Carga .env para que módulos que validan variables de entorno al importarse
// (src/lib/env.ts) no fallen al correr los tests — mismo mecanismo que usan
// los scripts en src/scripts/.
import "dotenv/config";
