import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAME, verificarSessionToken } from "@/lib/auth/session";

export async function middleware(request: NextRequest) {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  const session = token ? await verificarSessionToken(token) : null;

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Tras un alta o un reseteo de contraseña por un admin, el usuario debe
  // elegir una nueva antes de tocar el resto del panel — /cuenta queda
  // exenta para no generar un loop de redirects.
  if (session.debeCambiarPassword && request.nextUrl.pathname !== "/cuenta") {
    return NextResponse.redirect(new URL("/cuenta?forzado=1", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/cuenta"],
};
