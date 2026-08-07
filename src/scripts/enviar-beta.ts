// Envía un comprobante FIRMADO real contra el ambiente Beta de SUNAT
// (billService#sendBill). Requiere red real — a diferencia de
// probar-soap-offline.ts, esto SÍ pega contra e-beta.sunat.gob.pe.
//
// Uso: npx tsx src/scripts/enviar-beta.ts

import "dotenv/config";
import { prisma } from "@/server/db/client";
import { enviarComprobante } from "@/server/comprobantes/enviarComprobante";

const RUC_PRUEBA = "10764275981";

async function main() {
  const comprobante = await prisma.comprobante.findFirstOrThrow({
    where: { emisor: { ruc: RUC_PRUEBA }, estado: "FIRMADO" },
    orderBy: { createdAt: "desc" },
  });

  console.log(`Enviando ${comprobante.serie}-${comprobante.correlativo} a SUNAT Beta...`);

  const resultado = await enviarComprobante(comprobante.id);

  console.log("Resultado:", {
    estado: resultado.estado,
    cdrCodigoRespuesta: resultado.cdrCodigoRespuesta,
    cdrDescripcion: resultado.cdrDescripcion,
  });
}

main()
  .catch((error) => {
    console.error("Error enviando a Beta:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
