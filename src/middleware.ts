import { isCrossSiteMutation, readAccessToken } from "@/auth/sessionCookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Primera barrera de todas las rutas /api (Next.js solo la carga desde src/middleware.ts):
 * 1. Ningún otro sitio puede mandar cambios en nombre del usuario (CSRF).
 * 2. Sin sesión no se entra a una ruta privada.
 *
 * La firma del token y el rol se validan en cada ruta con withAuth (runtime de Node). Aquí no se
 * verifica la firma a propósito: el middleware corre en Edge y una falla de esa verificación
 * tumbaría todo el API.
 */

/** Rutas que funcionan sin access token. /api/auth/refresh se llama justo cuando ya venció. */
const PUBLIC_API_PATHS = new Set([
  "/api/auth/login",
  "/api/auth/refresh",
  "/api/auth/logout",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/health",
]);

function denied(status: 401 | 403, code: string, message: string) {
  return NextResponse.json({ success: false, error: { code, message } }, { status });
}

export function middleware(request: NextRequest) {
  if (isCrossSiteMutation(request)) {
    return denied(403, "FORBIDDEN", "Origen no permitido.");
  }

  if (PUBLIC_API_PATHS.has(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  if (!readAccessToken(request)) {
    return denied(401, "UNAUTHORIZED", "No hay sesión. Inicia sesión.");
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
