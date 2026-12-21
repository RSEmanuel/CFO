import { toErrorResponse, jsonSuccess } from "@/auth/http";
import { loginSchema } from "@/auth/schemas";
import { loginWithPassword } from "@/auth/service";
import { setSessionCookies } from "@/auth/sessionCookies";
import { NextRequest } from "next/server";

/** Los tokens van en cookies httpOnly; el cuerpo solo trae quién entró y cuánto dura el acceso. */
export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const { email, password } = loginSchema.parse(body);
    const { accessToken, refreshToken, user, expiresIn } = await loginWithPassword(email, password);
    const response = jsonSuccess({ user, expiresIn });
    setSessionCookies(response, { accessToken, refreshToken });
    return response;
  } catch (error) {
    return toErrorResponse(error);
  }
}
