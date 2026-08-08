import { notFound } from "next/navigation";
import { prisma } from "@/server/db/client";
import { AgregarEmisorForm } from "./AgregarEmisorForm";

export default async function NuevoEmisorPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = await params;
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
  if (!tenant) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">Nuevo RUC para {tenant.nombreComercial}</h1>
        <p className="text-sm text-gray-500">
          Crea un emisor más (en Beta) para este tenant, con series por defecto y homologación PENDIENTE.
        </p>
      </div>
      <AgregarEmisorForm tenantId={tenant.id} />
    </div>
  );
}
