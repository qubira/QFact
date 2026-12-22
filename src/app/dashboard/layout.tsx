import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { obtenerEmisorActual } from "@/lib/auth/emisorActual";
import { puedeEscribir } from "@/lib/auth/permisos";
import { listarEmisoresDelTenant } from "@/server/tenants/emisores";
import { prisma } from "@/server/db/client";
import { REGIMENES_TRIBUTARIOS } from "@/server/sunat/regimenes";
import { AppShell } from "@/components/AppShell";
import { Aviso } from "@/components/ui";
import { EmisorSelector } from "./EmisorSelector";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const sesion = await obtenerSesionActual();
  if (!sesion) {
    redirect("/login");
  }
  if (sesion.rol === "PLATFORM_ADMIN") {
    redirect("/admin");
  }
  if (!sesion.tenantId) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <Aviso tono="aviso" titulo="Tu usuario no está asociado a ninguna cuenta">
          Contacta a QUBIRA para que lo vinculen.
        </Aviso>
      </main>
    );
  }

  const [tenant, emisores, emisor] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: sesion.tenantId } }),
    listarEmisoresDelTenant(sesion.tenantId),
    obtenerEmisorActual(sesion.tenantId),
  ]);
  const suspendido = tenant?.estado === "SUSPENDIDO";

  return (
    <AppShell
      tipo="cuenta"
      rol={sesion.rol}
      email={sesion.email}
      cuenta={tenant?.nombreComercial ?? "QubiraFact"}
      puedeEmitir={Boolean(emisor) && !suspendido && puedeEscribir(sesion.rol)}
      emisor={
        emisor && (
          <EmisorSelector
            emisores={emisores.map((e) => ({ id: e.id, ruc: e.ruc, razonSocial: e.razonSocial }))}
            actual={{
              id: emisor.id,
              ruc: emisor.ruc,
              razonSocial: emisor.razonSocial,
              regimen: REGIMENES_TRIBUTARIOS[emisor.regimenTributario].nombreCorto,
              enProduccion: emisor.ambienteSunat === "PRODUCCION",
            }}
          />
        )
      }
    >
      {suspendido && (
        <Aviso tono="error" titulo="Tu cuenta está suspendida">
          No puedes emitir comprobantes nuevos hasta regularizarla. Contacta a QUBIRA.
        </Aviso>
      )}
      {children}
    </AppShell>
  );
}
