import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { AppShell } from "@/components/AppShell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const sesion = await obtenerSesionActual();
  if (!sesion) {
    redirect("/login");
  }
  if (sesion.rol !== "PLATFORM_ADMIN") {
    redirect("/dashboard");
  }

  return (
    <AppShell tipo="plataforma" rol={sesion.rol} email={sesion.email} cuenta="Plataforma QUBIRA">
      {children}
    </AppShell>
  );
}
