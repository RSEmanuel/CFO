import { extractBearerToken, verifyAccessToken } from "@/auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Rutas sin access token válido. /api/auth/refresh entra aquí porque se llama justo cuando el
 * access token ya venció; quien valida la sesión ahí es Cognito, con el refresh token.
 */
const PUBLIC_API_PATHS = new Set([
  "/api/auth/login",
  "/api/auth/refresh",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/health",
]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  if (PUBLIC_API_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  try {
    const token = extractBearerToken(request.headers.get("authorization"));
    await verifyAccessToken(token);
    return NextResponse.next();
  } catch (error) {
    const message = error instanceof Error ? error.message : "No autenticado.";
    const status =
      error instanceof Error && "status" in error && typeof error.status === "number"
        ? error.status
        : 401;

    return NextResponse.json(
      {
        success: false,
        error: {
          code: status === 500 ? "INTERNAL_ERROR" : "UNAUTHORIZED",
          message,
        },
      },
      { status },
    );
  }
}

export const config = {
  matcher: ["/api/:path*"],
};
