// Reporte de facturación interna (QUBIRA -> tenants) para un mes dado.
//
// Uso: npx tsx src/scripts/reporte-facturacion.ts [anio] [mes]
// Por defecto usa el mes actual.

import "dotenv/config";
import { prisma } from "@/server/db/client";
import { anioMesPeru } from "@/lib/fechaPeru";
import { calcularFacturacionTodosLosTenants } from "@/server/billing/calcularFacturacion";

async function main() {
  const actual = anioMesPeru(new Date());
  const anio = Number(process.argv[2] ?? actual.anio);
  const mes = Number(process.argv[3] ?? actual.mes);

  const reporte = await calcularFacturacionTodosLosTenants(anio, mes);

  console.log(`Facturación ${mes}/${anio}:\n`);
  for (const item of reporte) {
    console.log(`${item.nombreComercial}`);
    console.log(`  Plan: ${item.plan?.nombre ?? "(sin suscripción)"}`);
    console.log(`  Comprobantes emitidos: ${item.comprobantesEmitidos}`);
    if (item.plan) {
      console.log(`  Incluidos en el plan: ${item.plan.comprobantesIncluidosMes}`);
      console.log(`  Excedente: ${item.excedente}`);
      console.log(`  Monto base: ${item.plan.moneda} ${item.montoBase}`);
      console.log(`  Monto excedente: ${item.plan.moneda} ${item.montoExcedente}`);
    }
    console.log(`  Total a facturar: ${item.plan?.moneda ?? "PEN"} ${item.montoTotal}`);
    console.log(`  Estado: ${item.estadoFacturacion}\n`);
  }
}

main()
  .catch((error) => {
    console.error("Error generando el reporte de facturación:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
