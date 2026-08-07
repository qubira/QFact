// Prueba si SEE-SFS acepta una Boleta vía sendBill (igual que Factura) o si
// exige el flujo de resumen diario (sendSummary). Usa el emisor de prueba y
// el certificado ya cargado.
//
// Uso: npx tsx src/scripts/probar-boleta.ts

import "dotenv/config";
import { prisma } from "@/server/db/client";
import { crearComprobante } from "@/server/comprobantes/crearComprobante";
import { firmarComprobante } from "@/server/comprobantes/firmarComprobante";
import { enviarComprobante } from "@/server/comprobantes/enviarComprobante";

const RUC_PRUEBA = "10764275981";

async function main() {
  const emisor = await prisma.emisor.findUniqueOrThrow({ where: { ruc: RUC_PRUEBA } });

  const { comprobante } = await crearComprobante({
    emisorId: emisor.id,
    tipoComprobante: "BOLETA",
    serie: "B001",
    fechaEmision: new Date(),
    moneda: "PEN",
    cliente: { tipoDoc: "1", numDoc: "12345678", razonSocial: "Cliente Boleta Test" },
    items: [
      { descripcion: "Prueba de boleta", unidadMedida: "ZZ", cantidad: 1, valorUnitario: 30, tipoAfectacionIgv: "10" },
    ],
  });
  console.log(`Boleta creada: ${comprobante.serie}-${comprobante.correlativo}`);

  await firmarComprobante(comprobante.id);
  console.log("Firmada.");

  const resultado = await enviarComprobante(comprobante.id);
  console.log("Resultado del envío (sendBill):", {
    estado: resultado.estado,
    cdrCodigoRespuesta: resultado.cdrCodigoRespuesta,
    cdrDescripcion: resultado.cdrDescripcion,
  });
}

main()
  .catch((error) => {
    console.error("Error probando boleta:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
