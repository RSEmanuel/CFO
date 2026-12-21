import type { NextRequest, NextResponse } from "next/server";

/**
 * La sesión vive en cookies httpOnly: el código de la página no puede leerlas, así que un script
 * inyectado no se puede llevar los tokens. SameSite=Strict evita que otro sitio las use (CSRF).
 *
 * - ACCESS: el access token de Cognito. Solo viaja a /api.
 * - REFRESH: el refresh token. Solo viaja a /api/auth (renovar y cerrar sesión).
 *
 * La cookie del access token dura lo mismo que la del refresh aunque el token venza antes: al
 * renovar, Cognito necesita el usuario del token vencido para el SECRET_HASH.
 */
export const ACCESS_COOKIE = "cifra_at";
export const REFRESH_COOKIE = "cifra_rt";

/** Vigencia por defecto del refresh token de Cognito (30 días). */
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function baseOptions(path: string) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path,
  };
}

export function setSessionCookies(
  response: NextResponse,
  tokens: { accessToken: string; refreshToken?: string },
): void {
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, {
    ...baseOptions("/api"),
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  if (tokens.refreshToken) {
    response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
      ...baseOptions("/api/auth"),
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
  }
}

export function clearSessionCookies(response: NextResponse): void {
  response.cookies.set(ACCESS_COOKIE, "", { ...baseOptions("/api"), maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { ...baseOptions("/api/auth"), maxAge: 0 });
}

/**
 * Access token de la petición: primero la cookie de sesión; si no hay, el encabezado
 * Authorization: Bearer (scripts y pruebas). Devuelve null si no viene ninguno.
 */
export function readAccessToken(request: Pick<NextRequest, "cookies" | "headers">): string | null {
  const fromCookie = request.cookies.get(ACCESS_COOKIE)?.value;
  if (fromCookie) {
    return fromCookie;
  }
  const header = request.headers.get("authorization");
  if (!header) {
    return null;
  }
  const [scheme, token] = header.split(" ");
  return scheme === "Bearer" && token ? token : null;
}

export function readRefreshToken(request: Pick<NextRequest, "cookies">): string | null {
  return request.cookies.get(REFRESH_COOKIE)?.value || null;
}

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Defensa extra contra CSRF: una petición que cambia datos y trae Origin debe venir del mismo
 * sitio. Los navegadores siempre mandan Origin en POST/PUT/PATCH/DELETE.
 */
export function isCrossSiteMutation(request: Pick<NextRequest, "method" | "headers" | "nextUrl">): boolean {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
    return false;
  }
  const origin = request.headers.get("origin");
  if (!origin) {
    return false;
  }
  try {
    return new URL(origin).host !== request.nextUrl.host;
  } catch {
    return true;
  }
}
