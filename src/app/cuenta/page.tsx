import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerSesionActual } from "@/lib/auth/sesionActual";
import { NOMBRE_ROL } from "@/lib/etiquetas";
import type { RolUsuario } from "@/generated/prisma/enums";
import { logoutAction } from "@/app/login/actions";
import { Logo } from "@/components/Logo";
import { Aviso, Encabezado, Panel } from "@/components/ui";
import { CambiarPasswordForm } from "./CambiarPasswordForm";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function CuentaPage() {
  const sesion = await obtenerSesionActual();
  if (!sesion) {
    redirect("/login");
  }

  const forzado = sesion.debeCambiarPassword;
  const volver = sesion.rol === "PLATFORM_ADMIN" ? "/admin" : "/dashboard";

  return (
    <>
      <div className="flex items-center justify-between bg-marca-900 px-4 py-3 sm:px-8">
        <Logo />
        <form action={logoutAction}>
          <button type="submit" className="rounded-lg px-3 py-2 font-medium text-marca-100 hover:bg-white/10">
            Salir
          </button>
        </form>
      </div>
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-8">
        <Encabezado
          titulo="Mi cuenta"
          descripcion={`${sesion.email} · ${NOMBRE_ROL[sesion.rol as RolUsuario]}`}
          volver={forzado ? undefined : { href: volver, texto: "Volver al panel" }}
        />
        {forzado && (
          <Aviso tono="aviso" titulo="Elige una contraseña nueva para continuar">
            La que usaste para entrar era temporal.
          </Aviso>
        )}
        <Panel titulo="Cambiar contraseña">
          <CambiarPasswordForm email={sesion.email} />
        </Panel>
      </main>
    </>
  );
}
