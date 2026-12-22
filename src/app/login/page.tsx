import type { Metadata } from "next";
import { Logo, Simbolo } from "@/components/Logo";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Ingresar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-[5fr_6fr] lg:grid-rows-1">
      <div className="relative flex flex-col justify-between overflow-hidden bg-marca-900 px-6 py-6 text-white sm:px-12 lg:py-12">
        <Logo />
        <div className="relative z-10 hidden max-w-md space-y-3 lg:block">
          <p className="text-balance text-4xl font-bold leading-tight tracking-tight">
            Tus comprobantes, aceptados por SUNAT.
          </p>
          <p className="text-base text-marca-200">
            Emite facturas, boletas, notas y guías de remisión, y revisa cuánto te toca declarar cada mes.
          </p>
        </div>
        <Simbolo className="absolute -bottom-28 -right-28 hidden size-[30rem] text-marca-800 lg:block" />
        <p className="relative z-10 hidden text-marca-300 lg:block">Un producto de QUBIRA</p>
      </div>

      <main className="flex items-start justify-center px-6 py-12 lg:items-center">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-bold tracking-tight">Ingresa a tu panel</h1>
          <p className="mb-8 mt-1 text-tinta-suave">Usa el email con el que QUBIRA registró tu cuenta.</p>
          {/* Sin "next", loginAction decide el destino según el rol. */}
          <LoginForm next={next ?? ""} />
        </div>
      </main>
    </div>
  );
}
