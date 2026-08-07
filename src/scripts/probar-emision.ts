// Script manual para verificar el flujo de emisión (correlativo + totales +
// conteo mensual) contra el emisor de prueba (RUC 10764275981) sembrado por
// prisma/seed.ts. Útil mientras no existe todavía el panel ni la API REST.
//
// Uso: npx tsx src/scripts/probar-emision.ts

import "dotenv/config";
import { prisma } from "@/server/db/client";
import { crearComprobante } from "@/server/comprobantes/crearComprobante";

const RUC_PRUEBA = "10764275981";

async function main() {
  const emisor = await prisma.emisor.findUniqueOrThrow({ where: { ruc: RUC_PRUEBA } });

  const resultado = await crearComprobante({
    emisorId: emisor.id,
    tipoComprobante: "FACTURA",
    serie: "F001",
    fechaEmision: new Date(),
    moneda: "PEN",
    cliente: {
      tipoDoc: "6",
      numDoc: "20123456789",
      razonSocial: "Cliente de Prueba S.A.C.",
    },
    items: [
      {
        descripcion: "Servicio de prueba",
        unidadMedida: "ZZ",
        cantidad: 2,
        valorUnitario: 100,
        tipoAfectacionIgv: "10",
      },
    ],
  });

  console.log("Comprobante creado:", {
    id: resultado.comprobante.id,
    serie: resultado.comprobante.serie,
    correlativo: resultado.comprobante.correlativo,
    subtotal: resultado.comprobante.subtotal.toString(),
    igv: resultado.comprobante.igv.toString(),
    total: resultado.comprobante.total.toString(),
    estado: resultado.comprobante.estado,
    alertaLimiteMensual: resultado.alertaLimiteMensual,
  });
}

main()
  .catch((error) => {
    console.error("Error en la prueba de emisión:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
