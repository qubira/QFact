import Link from "next/link";
import { SearchX } from "lucide-react";
import { Vacio } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <div className="panel">
        <Vacio
          icono={<SearchX aria-hidden />}
          titulo="No encontramos esta página"
          accion={
            <Link href="/dashboard" className="btn btn-primario">
              Ir al inicio
            </Link>
          }
        >
          Puede que el enlace esté mal escrito o que el documento sea de otra cuenta.
        </Vacio>
      </div>
    </main>
  );
}
