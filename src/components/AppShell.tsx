"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ChartColumn,
  CircleUserRound,
  FilePlus2,
  FileWarning,
  House,
  KeyRound,
  Landmark,
  Layers,
  LogOut,
  Menu,
  ReceiptText,
  Store,
  Truck,
  Users,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/login/actions";
import { Logo } from "./Logo";

interface Enlace {
  href: string;
  texto: string;
  Icono: typeof House;
  exacto?: boolean;
}

const NAV_CUENTA: { titulo?: string; enlaces: Enlace[] }[] = [
  {
    enlaces: [
      { href: "/dashboard", texto: "Inicio", Icono: House, exacto: true },
      { href: "/dashboard/comprobantes", texto: "Comprobantes", Icono: ReceiptText },
      { href: "/dashboard/guias-remision", texto: "Guías de remisión", Icono: Truck },
      { href: "/dashboard/tributos", texto: "Tributos", Icono: Landmark },
    ],
  },
  {
    titulo: "Configuración",
    enlaces: [
      { href: "/dashboard/emisor", texto: "Emisor", Icono: Building2 },
      { href: "/dashboard/api-keys", texto: "API keys", Icono: KeyRound },
      { href: "/dashboard/usuarios", texto: "Usuarios", Icono: Users },
    ],
  },
];

const NAV_PLATAFORMA: typeof NAV_CUENTA = [
  {
    enlaces: [
      { href: "/admin/tenants", texto: "Clientes", Icono: Store },
      { href: "/admin/emisores", texto: "Emisores", Icono: Building2 },
      { href: "/admin/comprobantes", texto: "Con problemas", Icono: FileWarning },
      { href: "/admin/facturacion", texto: "Facturación", Icono: ChartColumn },
      { href: "/admin/planes", texto: "Planes", Icono: Layers },
    ],
  },
];

export function AppShell({
  tipo,
  rol,
  email,
  cuenta,
  emisor,
  puedeEmitir = false,
  children,
}: {
  tipo: "cuenta" | "plataforma";
  rol: string;
  email: string;
  cuenta: string;
  emisor?: React.ReactNode;
  puedeEmitir?: boolean;
  children: React.ReactNode;
}) {
  const ruta = usePathname();
  const cajon = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    cajon.current?.close();
  }, [ruta]);

  const grupos = (tipo === "plataforma" ? NAV_PLATAFORMA : NAV_CUENTA).map((g) => ({
    ...g,
    enlaces: g.enlaces.filter((e) => e.href !== "/dashboard/usuarios" || rol === "TENANT_ADMIN"),
  }));

  const contenido = (
    <div className="flex h-full flex-col gap-6 overflow-y-auto px-4 py-5 text-marca-100">
      <Link href={tipo === "plataforma" ? "/admin" : "/dashboard"} className="px-2">
        <Logo />
      </Link>

      {emisor}

      {puedeEmitir && (
        <Link href="/dashboard/comprobantes/nuevo" className="btn btn-emitir">
          <FilePlus2 aria-hidden />
          Emitir comprobante
        </Link>
      )}

      <nav aria-label="Principal" className="flex-1 space-y-6">
        {grupos.map((grupo, i) => (
          <div key={grupo.titulo ?? i}>
            {grupo.titulo && <p className="mb-1.5 px-3 text-xs font-medium text-marca-300">{grupo.titulo}</p>}
            <ul className="space-y-0.5">
              {grupo.enlaces.map((enlace) => (
                <li key={enlace.href}>
                  <EnlaceNav {...enlace} activo={estaActivo(ruta, enlace)} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-0.5 border-t border-white/10 pt-4">
        <div className="px-3 pb-2">
          <p className="truncate font-semibold text-white">{cuenta}</p>
          <p className="truncate text-xs text-marca-300" title={email}>
            {email}
          </p>
        </div>
        <EnlaceNav href="/cuenta" texto="Mi cuenta" Icono={CircleUserRound} activo={ruta === "/cuenta"} />
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 font-medium transition-colors hover:bg-white/8 hover:text-white"
          >
            <LogOut aria-hidden className="size-[1.125rem]" />
            Salir
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:pl-64">
      <a
        href="#contenido"
        className="btn btn-primario fixed left-4 top-4 z-50 -translate-y-20 focus:translate-y-0"
      >
        Saltar al contenido
      </a>

      <aside className="fixed inset-y-0 left-0 hidden w-64 bg-marca-900 lg:block">{contenido}</aside>

      <div className="sticky top-0 z-30 flex items-center justify-between bg-marca-900 px-4 py-2.5 lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => cajon.current?.showModal()}
          className="rounded-lg p-2.5 text-white hover:bg-white/10"
          aria-label="Abrir menú"
        >
          <Menu aria-hidden className="size-5" />
        </button>
      </div>

      <dialog
        ref={cajon}
        className="cajon lg:hidden"
        aria-label="Menú"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <button
          type="button"
          onClick={() => cajon.current?.close()}
          className="absolute right-3 top-4 rounded-lg p-2.5 text-white hover:bg-white/10"
          aria-label="Cerrar menú"
        >
          <X aria-hidden className="size-5" />
        </button>
        {contenido}
      </dialog>

      <main id="contenido" className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-8 sm:py-9">
        {children}
      </main>
    </div>
  );
}

function estaActivo(ruta: string, { href, exacto }: Enlace): boolean {
  return ruta === href || (!exacto && ruta.startsWith(`${href}/`));
}

function EnlaceNav({ href, texto, Icono, activo }: Enlace & { activo: boolean }) {
  return (
    <Link
      href={href}
      aria-current={activo ? "page" : undefined}
      className={`flex items-center gap-3 rounded-lg px-3 py-2 font-medium transition-colors ${
        activo ? "bg-white/12 text-white" : "hover:bg-white/8 hover:text-white"
      }`}
    >
      <Icono aria-hidden className={`size-[1.125rem] shrink-0 ${activo ? "text-aji-400" : ""}`} />
      {texto}
    </Link>
  );
}
