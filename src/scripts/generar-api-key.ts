// Genera una API key para el emisor de prueba (RUC 10764275981). La clave
// en texto plano solo se muestra acá — no queda guardada en ningún lado más
// que en este stdout.
//
// Uso: npx tsx src/scripts/generar-api-key.ts

import "dotenv/config";
import { prisma } from "@/server/db/client";
import { crearApiKey } from "@/server/tenants/apiKeys";

const RUC_PRUEBA = "10764275981";

async function main() {
  const emisor = await prisma.emisor.findUniqueOrThrow({ where: { ruc: RUC_PRUEBA } });
  const { claveTextoPlano, prefijo } = await crearApiKey(emisor.id, "Prueba local");

  console.log(`API key creada (prefijo ${prefijo}):`);
  console.log(claveTextoPlano);
}

main()
  .catch((error) => {
    console.error("Error generando la API key:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
