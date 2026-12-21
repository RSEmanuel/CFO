/**
 * La sesión vive en cookies httpOnly que pone el servidor: el navegador las manda solo y el código
 * de la página no las puede leer. Aquí solo queda una marca de que hay sesión (sin ningún token)
 * para decidir a dónde mandar al usuario al abrir el portal.
 */
export const SESSION_HINT_KEY = "cifra.session";

/** Claves viejas: los tokens vivían en localStorage. Se borran al entrar y al salir. */
const LEGACY_TOKEN_KEYS = ["cfo.accessToken", "cfo.refreshToken"];

export function hasSessionHint(): boolean {
  try {
    return typeof window !== "undefined" && localStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSessionHint(active: boolean): void {
  try {
    for (const key of LEGACY_TOKEN_KEYS) localStorage.removeItem(key);
    if (active) {
      localStorage.setItem(SESSION_HINT_KEY, "1");
    } else {
      localStorage.removeItem(SESSION_HINT_KEY);
    }
  } catch {
    // Sin almacenamiento la marca no persiste; la cookie sigue mandando.
  }
}

export type ApiErrorBody = {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
};

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(code: string, message: string, status: number, details?: Record<string, unknown>) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

// Rutas que no se reintentan: un 401 ahí no significa token vencido.
const NO_REFRESH_PATHS = ["/api/auth/login", "/api/auth/refresh", "/api/auth/logout"];

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Pide al servidor renovar el access token con el refresh token de la cookie. Varias llamadas con
 * 401 a la vez comparten la misma renovación. Si falla, se borra la marca de sesión.
 */
export function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight;
  }
  refreshInFlight = (async () => {
    try {
      const response = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" });
      if (!response.ok) {
        setSessionHint(false);
        return false;
      }
      return true;
    } catch {
      setSessionHint(false);
      return false;
    }
  })().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const send = () => {
    const headers = new Headers(init.headers);
    if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    return fetch(path, { ...init, headers, credentials: "same-origin" });
  };

  let response = await send();
  // Token vencido: se renueva una sola vez y se repite la llamada original.
  if (response.status === 401 && !NO_REFRESH_PATHS.includes(path)) {
    if (await refreshAccessToken()) {
      response = await send();
    }
  }

  let payload: { success: true; data: T } | ApiErrorBody;
  try {
    payload = (await response.json()) as { success: true; data: T } | ApiErrorBody;
  } catch {
    throw new ApiError(
      "INTERNAL_ERROR",
      "La respuesta del servidor no es JSON válido.",
      response.status,
    );
  }

  if (!payload || typeof payload !== "object" || !("success" in payload)) {
    throw new ApiError("INTERNAL_ERROR", "La respuesta del servidor no es JSON válido.", response.status);
  }

  if (!payload.success) {
    throw new ApiError(payload.error.code, payload.error.message, response.status, payload.error.details);
  }
  return payload.data;
}

export async function uploadWithProgress(
  path: string,
  formData: FormData,
  onProgress: (pct: number) => void,
): Promise<unknown> {
  const attempt = (retried: boolean): Promise<unknown> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", path);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      xhr.onload = () => {
        // Igual que apiRequest: con el token vencido se renueva una vez y se vuelve a subir.
        if (xhr.status === 401 && !retried) {
          refreshAccessToken()
            .then((renewed) => (renewed ? attempt(true) : Promise.reject(new ApiError("UNAUTHORIZED", "La sesión venció.", 401))))
            .then(resolve, reject);
          return;
        }
        try {
          const payload = JSON.parse(xhr.responseText) as { success: true; data: unknown } | ApiErrorBody;
          if (!payload.success) {
            reject(
              new ApiError(payload.error.code, payload.error.message, xhr.status, payload.error.details),
            );
            return;
          }
          onProgress(100);
          resolve(payload.data);
        } catch (error) {
          reject(error);
        }
      };
      xhr.onerror = () => reject(new ApiError("INTERNAL_ERROR", "No se pudo completar la carga.", 0));
      xhr.send(formData);
    });

  return attempt(false);
}
