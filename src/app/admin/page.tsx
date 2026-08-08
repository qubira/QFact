import { redirect } from "next/navigation";

// No hay un "home" propio de /admin — /admin/tenants es el hub más útil
// (estado de cuenta, plan y usuarios de cada cliente). Sin esta página,
// /admin (destino por defecto tras el login de un PLATFORM_ADMIN) daba 404.
export default function AdminIndexPage() {
  redirect("/admin/tenants");
}
