// Genera el PDF del último comprobante ACEPTADO y lo guarda en el
// scratchpad de la sesión para revisarlo visualmente.
//
// Uso: npx tsx src/scripts/probar-pdf.ts

import "dotenv/config";
import { writeFileSync } from "node:fs";
import { prisma } from "@/server/db/client";
import { generarPdfDeComprobante } from "@/server/comprobantes/generarPdf";

const RUTA_SALIDA =
  "C:\\Users\\Hp\\AppData\\Local\\Temp\\claude\\c--PROYECTOS-WEB-QubiraFact\\6d5b680e-596f-4fb6-a4e8-13765a577cc7\\scratchpad\\comprobante-prueba.pdf";

async function main() {
  const comprobante = await prisma.comprobante.findFirstOrThrow({
    where: { estado: { in: ["ACEPTADO", "OBSERVADO"] } },
    orderBy: { updatedAt: "desc" },
  });

  const pdf = await generarPdfDeComprobante(comprobante.id);
  writeFileSync(RUTA_SALIDA, pdf);

  console.log(`PDF generado (${pdf.length} bytes) para ${comprobante.serie}-${comprobante.correlativo}`);
  console.log(`Guardado en: ${RUTA_SALIDA}`);
}

main()
  .catch((error) => {
    console.error("Error generando el PDF:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
