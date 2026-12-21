import { jsonSuccess } from "@/auth/http";
import { clearSessionCookies } from "@/auth/sessionCookies";

/** Cierra la sesión borrando las cookies. Es pública: sirve aunque el access token ya haya vencido. */
export async function POST() {
  const response = jsonSuccess({ loggedOut: true });
  clearSessionCookies(response);
  return response;
}
