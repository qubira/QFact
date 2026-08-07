import { randomBytes, createHash } from "node:crypto";
import { prisma } from "@/server/db/client";

const PREFIJO_LONGITUD = 12;

function hashClave(clave: string): string {
  return createHash("sha256").update(clave).digest("hex");
}

export interface ApiKeyCreada {
  claveTextoPlano: string; // se muestra una sola vez — no se puede recuperar después
  id: string;
  prefijo: string;
}

export async function crearApiKey(emisorId: string, nombre: string): Promise<ApiKeyCreada> {
  const claveTextoPlano = `qf_${randomBytes(24).toString("hex")}`;

  const registro = await prisma.apiKey.create({
    data: {
      emisorId,
      nombre,
      claveHash: hashClave(claveTextoPlano),
      prefijo: claveTextoPlano.slice(0, PREFIJO_LONGITUD),
    },
  });

  return { claveTextoPlano, id: registro.id, prefijo: registro.prefijo };
}

// Resuelve una API key en texto plano al Emisor dueño, o null si no existe /
// está inactiva. Actualiza ultimoUso en segundo plano (no bloquea la respuesta).
export async function resolverEmisorPorApiKey(claveTextoPlano: string) {
  if (!claveTextoPlano.startsWith("qf_")) return null;

  const registro = await prisma.apiKey.findFirst({
    where: { claveHash: hashClave(claveTextoPlano), activa: true },
    include: { emisor: true },
  });
  if (!registro) return null;

  void prisma.apiKey.update({ where: { id: registro.id }, data: { ultimoUso: new Date() } }).catch(() => {});

  return registro.emisor;
}
