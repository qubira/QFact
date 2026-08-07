// Genera el XML UBL 2.1 del último comprobante creado por probar-emision.ts,
// para revisarlo visualmente antes de conectar el módulo de firma.
//
// Uso: npx tsx src/scripts/probar-xml.ts

import "dotenv/config";
import { prisma } from "@/server/db/client";
import { obtenerComprobanteParaXml } from "@/server/comprobantes/obtenerParaXml";
import { generarXmlComprobante, nombreArchivo } from "@/server/sunat/ubl";

async function main() {
  const comprobante = await prisma.comprobante.findFirstOrThrow({
    orderBy: { createdAt: "desc" },
    include: { emisor: true },
  });

  const datosXml = await obtenerComprobanteParaXml(comprobante.id);
  const xml = generarXmlComprobante(datosXml);

  const nombre = nombreArchivo(
    comprobante.emisor.ruc,
    comprobante.tipoComprobante,
    comprobante.serie,
    comprobante.correlativo,
  );

  console.log(`Nombre de archivo esperado por SEE-SFS: ${nombre}.xml`);
  console.log(xml);
}

main()
  .catch((error) => {
    console.error("Error generando el XML:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
