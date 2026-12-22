import type { Metadata } from "next";
import { exigirPlataforma } from "@/lib/auth/plataforma";
import { Encabezado } from "@/components/ui";
import { AltaClienteForm } from "./AltaClienteForm";

export const metadata: Metadata = { title: "Nuevo cliente" };

export default async function NuevoClientePage() {
  await exigirPlataforma();
  return (
    <>
      <Encabezado
        volver={{ href: "/admin/tenants", texto: "Clientes" }}
        titulo="Nuevo cliente"
        descripcion="Crea la cuenta, su primer RUC en el ambiente de pruebas con series listas, y su administrador."
      />
      <AltaClienteForm />
    </>
  );
}
