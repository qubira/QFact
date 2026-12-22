import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirPlataforma } from "@/lib/auth/plataforma";
import { prisma } from "@/server/db/client";
import { CamposEmisorNuevo } from "@/components/CamposEmisorNuevo";
import { FormAccion } from "@/components/formulario";
import { Encabezado, Panel } from "@/components/ui";
import { agregarEmisorAction } from "./actions";

export const metadata: Metadata = { title: "Agregar RUC" };

export default async function NuevoEmisorPage({ params }: { params: Promise<{ tenantId: string }> }) {
  await exigirPlataforma();
  const { tenantId } = await params;
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
  if (!tenant) {
    notFound();
  }

  return (
    <>
      <Encabezado
        volver={{ href: "/admin/tenants", texto: "Clientes" }}
        titulo={`Agregar RUC a ${tenant.nombreComercial}`}
        descripcion="Empieza en el ambiente de pruebas, con sus series ya creadas."
      />
      <Panel>
        <FormAccion
          accion={agregarEmisorAction.bind(null, tenant.id)}
          boton="Agregar RUC"
          enviando="Agregando…"
          className="space-y-6"
        >
          <CamposEmisorNuevo />
        </FormAccion>
      </Panel>
    </>
  );
}
