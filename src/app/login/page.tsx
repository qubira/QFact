import { LoginForm } from "./LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  // "" (no "/dashboard" fijo) — si no vino de un redirect a una ruta
  // protegida específica, loginAction decide el destino según el rol.
  return <LoginForm next={next ?? ""} />;
}
