import { prisma } from "@/server/db/client";

export async function listarGuiasRemision(emisorId: string) {
  return prisma.guiaRemision.findMany({
    where: { emisorId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}
