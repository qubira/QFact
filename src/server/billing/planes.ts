import { prisma } from "@/server/db/client";

export async function listarPlanes() {
  return prisma.plan.findMany({ orderBy: { precio: "asc" } });
}

export interface CrearPlanInput {
  nombre: string;
  comprobantesIncluidosMes: number;
  precio: number;
  precioExcedente: number;
  moneda: string;
}

export async function crearPlan(input: CrearPlanInput) {
  return prisma.plan.create({ data: input });
}

export async function alternarPlanActivo(id: string, activo: boolean) {
  return prisma.plan.update({ where: { id }, data: { activo } });
}
