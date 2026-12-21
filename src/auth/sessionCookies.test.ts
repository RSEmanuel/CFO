import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";
import { jsonSuccess } from "@/auth/http";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearSessionCookies,
  isCrossSiteMutation,
  readAccessToken,
  readRefreshToken,
  setSessionCookies,
} from "@/auth/sessionCookies";

function request(url: string, init: { method?: string; headers?: Record<string, string> } = {}) {
  return new NextRequest(url, { method: init.method ?? "GET", headers: init.headers });
}

describe("cookies de sesión", () => {
  it("son httpOnly, SameSite=Strict y cada una con su ruta", () => {
    const response = jsonSuccess({ ok: true });
    setSessionCookies(response, { accessToken: "a", refreshToken: "r" });
    const access = response.cookies.get(ACCESS_COOKIE);
    const refresh = response.cookies.get(REFRESH_COOKIE);
    assert.equal(access?.value, "a");
    assert.equal(access?.httpOnly, true);
    assert.equal(access?.sameSite, "strict");
    assert.equal(access?.path, "/api");
    assert.equal(refresh?.value, "r");
    assert.equal(refresh?.httpOnly, true);
    assert.equal(refresh?.path, "/api/auth");
  });

  it("al cerrar sesión las dos cookies vencen", () => {
    const response = jsonSuccess({ ok: true });
    clearSessionCookies(response);
    assert.equal(response.cookies.get(ACCESS_COOKIE)?.maxAge, 0);
    assert.equal(response.cookies.get(REFRESH_COOKIE)?.maxAge, 0);
  });

  it("lee el token de la cookie y, si no hay, del encabezado Bearer", () => {
    assert.equal(readAccessToken(request("https://app.test/api/x", { headers: { cookie: `${ACCESS_COOKIE}=c1` } })), "c1");
    assert.equal(readAccessToken(request("https://app.test/api/x", { headers: { authorization: "Bearer h1" } })), "h1");
    assert.equal(readAccessToken(request("https://app.test/api/x", { headers: { authorization: "Basic h1" } })), null);
    assert.equal(readAccessToken(request("https://app.test/api/x")), null);
    assert.equal(readRefreshToken(request("https://app.test/api/auth/refresh", { headers: { cookie: `${REFRESH_COOKIE}=r1` } })), "r1");
  });
});

describe("protección CSRF", () => {
  it("bloquea cambios que vienen de otro sitio", () => {
    assert.equal(
      isCrossSiteMutation(request("https://app.test/api/x", { method: "POST", headers: { origin: "https://evil.test" } })),
      true,
    );
  });

  it("deja pasar el mismo sitio, las lecturas y las llamadas sin Origin", () => {
    assert.equal(isCrossSiteMutation(request("https://app.test/api/x", { method: "POST", headers: { origin: "https://app.test" } })), false);
    assert.equal(isCrossSiteMutation(request("https://app.test/api/x", { method: "GET", headers: { origin: "https://evil.test" } })), false);
    assert.equal(isCrossSiteMutation(request("https://app.test/api/x", { method: "DELETE" })), false);
  });
});
