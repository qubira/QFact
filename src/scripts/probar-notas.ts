// Prueba Nota de Crédito y Nota de Débito contra SUNAT Beta real — hasta
// ahora solo se habían probado Factura y Boleta. Crea una factura de
// referencia, y una NC + una ND que la afectan.
//
// Uso: npx tsx src/scripts/probar-notas.ts

import "dotenv/config";
import { prisma } from "@/server/db/client";
import { crearComprobante } from "@/server/comprobantes/crearComprobante";
import { firmarComprobante } from "@/server/comprobantes/firmarComprobante";
import { enviarComprobante } from "@/server/comprobantes/enviarComprobante";
import { MOTIVO_NOTA_CREDITO } from "@/server/sunat/catalogs/catalogo09";
import { MOTIVO_NOTA_DEBITO } from "@/server/sunat/catalogs/catalogo10";

const RUC_PRUEBA = "10764275981";

async function emitir(descripcion: string, input: Parameters<typeof crearComprobante>[0]) {
  const { comprobante } = await crearComprobante(input);
  console.log(`${descripcion} creado: ${comprobante.serie}-${comprobante.correlativo}`);
  await firmarComprobante(comprobante.id);
  const resultado = await enviarComprobante(comprobante.id);
  console.log(`${descripcion} — resultado:`, {
    estado: resultado.estado,
    cdrCodigoRespuesta: resultado.cdrCodigoRespuesta,
    cdrDescripcion: resultado.cdrDescripcion,
  });
  return resultado;
}

async function main() {
  const emisor = await prisma.emisor.findUniqueOrThrow({ where: { ruc: RUC_PRUEBA } });

  const factura = await emitir("Factura de referencia", {
    emisorId: emisor.id,
    tipoComprobante: "FACTURA",
    serie: "F001",
    fechaEmision: new Date(),
    moneda: "PEN",
    cliente: { tipoDoc: "6", numDoc: "20123456789", razonSocial: "Cliente Notas Test" },
    items: [
      { descripcion: "Producto de referencia", unidadMedida: "ZZ", cantidad: 2, valorUnitario: 40, tipoAfectacionIgv: "10" },
    ],
  });

  await emitir("Nota de Crédito", {
    emisorId: emisor.id,
    tipoComprobante: "NOTA_CREDITO",
    serie: "FC01",
    fechaEmision: new Date(),
    moneda: "PEN",
    cliente: { tipoDoc: "6", numDoc: "20123456789", razonSocial: "Cliente Notas Test" },
    items: [
      { descripcion: "Anulación de producto de referencia", unidadMedida: "ZZ", cantidad: 2, valorUnitario: 40, tipoAfectacionIgv: "10" },
    ],
    documentoReferenciaId: factura.id,
    motivoNota: MOTIVO_NOTA_CREDITO.ANULACION_OPERACION,
  });

  await emitir("Nota de Débito", {
    emisorId: emisor.id,
    tipoComprobante: "NOTA_DEBITO",
    serie: "FD01",
    fechaEmision: new Date(),
    moneda: "PEN",
    cliente: { tipoDoc: "6", numDoc: "20123456789", razonSocial: "Cliente Notas Test" },
    items: [
      { descripcion: "Interés por mora sobre factura de referencia", unidadMedida: "ZZ", cantidad: 1, valorUnitario: 15, tipoAfectacionIgv: "10" },
    ],
    documentoReferenciaId: factura.id,
    motivoNota: MOTIVO_NOTA_DEBITO.INTERESES_POR_MORA,
  });
}

main()
  .catch((error) => {
    console.error("Error probando notas:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
