import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { ApiError, SESSION_HINT_KEY, apiRequest } from "./api";

type Call = { url: string; auth: string | null; credentials: RequestCredentials | undefined };

const store = new Map<string, string>();
const memoryStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
};
Object.assign(globalThis, { window: globalThis, localStorage: memoryStorage });

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const unauthorized = () => json(401, { success: false, error: { code: "UNAUTHORIZED", message: "No autenticado" } });

/**
 * fetch falso con la sesión en una cookie simulada: las llamadas a datos dan 401 hasta que la
 * renovación «pone» la cookie nueva.
 */
function mockFetch(options: { refreshOk: boolean; acceptRenewed: boolean }): Call[] {
  const calls: Call[] = [];
  let renewed = false;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, auth: new Headers(init?.headers).get("Authorization"), credentials: init?.credentials });
    if (url === "/api/auth/refresh") {
      // Respuesta lenta para que las llamadas en paralelo choquen con la renovación en curso.
      await new Promise((resolve) => setTimeout(resolve, 10));
      if (!options.refreshOk) return unauthorized();
      renewed = true;
      return json(200, { success: true, data: { expiresIn: 3600 } });
    }
    if (renewed && options.acceptRenewed) {
      return json(200, { success: true, data: { ok: url } });
    }
    return unauthorized();
  }) as typeof fetch;
  return calls;
}

describe("apiRequest con sesión en cookies", () => {
  beforeEach(() => {
    store.clear();
    store.set(SESSION_HINT_KEY, "1");
  });

  it("nunca manda tokens en Authorization: viaja la cookie", async () => {
    const calls = mockFetch({ refreshOk: true, acceptRenewed: true });
    await apiRequest("/api/admin/users");
    assert.ok(calls.every((call) => call.auth === null));
    assert.ok(calls.every((call) => call.credentials === "same-origin"));
  });

  it("401 renueva y reintenta una sola vez", async () => {
    const calls = mockFetch({ refreshOk: true, acceptRenewed: true });
    const data = await apiRequest<{ ok: string }>("/api/admin/users");

    assert.deepEqual(data, { ok: "/api/admin/users" });
    assert.deepEqual(
      calls.map((call) => call.url),
      ["/api/admin/users", "/api/auth/refresh", "/api/admin/users"],
    );
  });

  it("si el reintento vuelve a dar 401 no renueva otra vez", async () => {
    const calls = mockFetch({ refreshOk: true, acceptRenewed: false });
    await assert.rejects(apiRequest("/api/admin/users"), (error: unknown) => error instanceof ApiError && error.status === 401);

    assert.equal(calls.filter((call) => call.url === "/api/auth/refresh").length, 1);
    assert.equal(calls.length, 3);
  });

  it("varias llamadas con 401 a la vez comparten una sola renovación", async () => {
    const calls = mockFetch({ refreshOk: true, acceptRenewed: true });
    await Promise.all([apiRequest("/api/a"), apiRequest("/api/b"), apiRequest("/api/c")]);

    assert.equal(calls.filter((call) => call.url === "/api/auth/refresh").length, 1);
  });

  it("si la renovación falla borra la marca de sesión", async () => {
    mockFetch({ refreshOk: false, acceptRenewed: true });
    await assert.rejects(apiRequest("/api/admin/users"), ApiError);

    assert.equal(store.has(SESSION_HINT_KEY), false);
  });
});
