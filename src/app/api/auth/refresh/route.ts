import { AppError } from "@/auth/errors";
import { toErrorResponse, jsonSuccess } from "@/auth/http";
import { refreshSession } from "@/auth/service";
import { clearSessionCookies, readAccessToken, readRefreshToken, setSessionCookies } from "@/auth/sessionCookies";
import { NextRequest } from "next/server";

/**
 * Renueva el access token con el refresh token de la cookie. El access token vencido (también en
 * cookie) solo sirve para sacar el username del SECRET_HASH; quien valida es Cognito.
 */
export async function POST(request: NextRequest) {
  try {
    const refreshToken = readRefreshToken(request);
    if (!refreshToken) {
      throw new AppError("UNAUTHORIZED", "La sesión venció. Inicia sesión de nuevo.", 401);
    }
    const data = await refreshSession(refreshToken, readAccessToken(request));
    const response = jsonSuccess({ expiresIn: data.expiresIn });
    setSessionCookies(response, { accessToken: data.accessToken });
    return response;
  } catch (error) {
    const response = toErrorResponse(error);
    // Si Cognito ya no acepta el refresh token, se borra la sesión para no reintentar en vano.
    if (response.status === 401) {
      clearSessionCookies(response);
    }
    return response;
  }
}
