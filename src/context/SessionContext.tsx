"use client";

import { apiRequest, hasSessionHint, setSessionHint } from "@/lib/api";
import { DEV_PARTNER_EMAIL, isClientDevAuthBypass } from "@/lib/dev-flags";
import { setErrorReportTenant } from "@/lib/report-client-error";
import type { PeriodView, SessionUser, TenantOption } from "@/lib/session-types";
import type { LedgerPeriodPayload } from "@/services/ledgerPeriodService";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type SessionContextValue = {
  user: SessionUser | null;
  tenants: TenantOption[];
  tenantId: string;
  anio: number;
  periodo: number;
  periodView: PeriodView;
  availablePeriods: string[];
  activePeriod: string | null;
  periodsLoading: boolean;
  loading: boolean;
  setTenantId: (id: string) => void;
  setPeriodo: (periodo: number) => void;
  setAnio: (anio: number) => void;
  setPeriodView: (view: PeriodView) => void;
  selectPeriod: (value: string) => void;
  setCorte: (value: string) => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  refreshPeriods: () => void;
  /** Rol con el que se pinta la interfaz; difiere de user.role solo en vista de cliente. */
  effectiveRole: SessionUser["role"] | undefined;
  /** Solo puede estar activo para ADMIN o CFO_PARTNER. */
  isClientPreviewMode: boolean;
  canClientPreview: boolean;
  toggleClientPreviewMode: () => void;
};

const CLIENT_PREVIEW_KEY = "cifra.clientPreviewMode";

/** 30 minutos sin tocar el portal cierran la sesión. */
const IDLE_LOGOUT_MS = 30 * 60 * 1000;

function readClientPreviewFlag(): boolean {
  try {
    return localStorage.getItem(CLIENT_PREVIEW_KEY) === "true";
  } catch {
    return false;
  }
}

function writeClientPreviewFlag(value: boolean): void {
  try {
    if (value) {
      localStorage.setItem(CLIENT_PREVIEW_KEY, "true");
    } else {
      localStorage.removeItem(CLIENT_PREVIEW_KEY);
    }
  } catch {
    // Sin almacenamiento la vista de cliente dura solo esta pestaña.
  }
}

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [tenants, setTenants] = useState<TenantOption[]>([]);
  const [tenantId, setTenantId] = useState("");
  const [anio, setAnio] = useState(2026);
  const [periodo, setPeriodo] = useState(7);
  const [periodView, setPeriodView] = useState<PeriodView>("ytd");
  const [availablePeriods, setAvailablePeriods] = useState<string[]>([]);
  const [activePeriod, setActivePeriod] = useState<string | null>(null);
  const [periodsLoading, setPeriodsLoading] = useState(false);
  const [periodRefreshKey, setPeriodRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [clientPreviewFlag, setClientPreviewFlag] = useState(false);

  useEffect(() => {
    setClientPreviewFlag(readClientPreviewFlag());
  }, []);

  // Los errores del navegador se atribuyen a la empresa que se está consultando.
  useEffect(() => {
    setErrorReportTenant(tenantId);
  }, [tenantId]);

  const refreshMe = useCallback(async () => {
    const me = await apiRequest<SessionUser>("/api/auth/me");
    setUser(me);
    const list = await apiRequest<TenantOption[]>("/api/tenants");
    setTenants(list);
    setTenantId((current) => {
      // Al entrar manda la empresa propia; el menú solo ofrece las que la API permite.
      if (current && list.some((item) => item.id === current)) {
        return current;
      }
      return me.tenantId;
    });
  }, []);

  useEffect(() => {
    if (!tenantId) {
      setAvailablePeriods([]);
      setActivePeriod(null);
      setPeriodsLoading(false);
      return;
    }
    const controller = new AbortController();
    setPeriodsLoading(true);
    apiRequest<LedgerPeriodPayload>(
      `/api/metrics/available-periods?tenantId=${encodeURIComponent(tenantId)}`,
      { signal: controller.signal },
    )
      .then((payload) => {
        if (controller.signal.aborted) return;
        setAvailablePeriods(payload.availablePeriods);
        setActivePeriod((current) => {
          const next =
            current && payload.availablePeriods.includes(current)
              ? current
              : payload.latestPeriod;
          if (next) {
            const [year, month] = next.split("-").map(Number);
            setAnio(year);
            setPeriodo(month);
            setPeriodView("mensual");
          }
          return next;
        });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error("No se pudieron resolver los periodos del tenant.", error);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPeriodsLoading(false);
      });
    return () => controller.abort();
  }, [tenantId, periodRefreshKey]);

  const login = useCallback(
    async (email: string, password: string) => {
      // El servidor deja la sesión en cookies httpOnly; aquí no se guarda ningún token.
      await apiRequest<{
        user: { id: string; email: string; role: SessionUser["role"]; tenantId: string };
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setSessionHint(true);
      await refreshMe();
      router.push("/dashboard");
    },
    [refreshMe, router],
  );

  useEffect(() => {
    let cancelled = false;

    async function boot(): Promise<void> {
      const hasSession = hasSessionHint();
      try {
        if (!hasSession && isClientDevAuthBypass) {
          await login(DEV_PARTNER_EMAIL, "DevMode123!");
          return;
        }
        if (!hasSession) {
          setSessionHint(false); // limpia tokens viejos de localStorage, si quedaban
          return;
        }
        await refreshMe();
      } catch {
        setSessionHint(false);
        if (!cancelled) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, [login, refreshMe]);

  const logout = useCallback(() => {
    setSessionHint(false);
    // Borra las cookies de sesión en el servidor; si la red falla, vencen solas.
    void fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => undefined);
    setUser(null);
    setTenants([]);
    setClientPreviewFlag(false);
    writeClientPreviewFlag(false);
    router.push("/login");
  }, [router]);

  // Sin actividad durante IDLE_LOGOUT_MS se cierra la sesión: el portal tiene cifras de clientes.
  useEffect(() => {
    if (!user) {
      return;
    }
    let lastActivity = Date.now();
    const markActive = () => {
      lastActivity = Date.now();
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart", "mousemove"] as const;
    for (const name of events) window.addEventListener(name, markActive, { passive: true });
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity > IDLE_LOGOUT_MS) {
        logout();
      }
    }, 60_000);
    return () => {
      for (const name of events) window.removeEventListener(name, markActive);
      window.clearInterval(timer);
    };
  }, [user, logout]);

  const setCorte = useCallback((value: string) => {
    if (value === "ytd") {
      setPeriodView("ytd");
      setPeriodo(12);
      return;
    }
    const month = Number(value);
    if (Number.isInteger(month) && month >= 1 && month <= 12) {
      setPeriodView("mensual");
      setPeriodo(month);
    }
  }, []);

  const selectPeriod = useCallback((value: string) => {
    const [year, month] = value.split("-").map(Number);
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return;
    setAnio(year);
    setPeriodo(month);
    setActivePeriod(value);
    setPeriodView("mensual");
  }, []);
  const refreshPeriods = useCallback(() => setPeriodRefreshKey((value) => value + 1), []);

  // La vista de cliente es solo de interfaz: la API sigue autorizando con el rol real.
  const canClientPreview = user?.role === "ADMIN" || user?.role === "CFO_PARTNER";
  const isClientPreviewMode = canClientPreview && clientPreviewFlag;
  const effectiveRole: SessionUser["role"] | undefined = isClientPreviewMode ? "CLIENT_VIEWER" : user?.role;
  const toggleClientPreviewMode = useCallback(() => {
    setClientPreviewFlag((current) => {
      const next = !current;
      writeClientPreviewFlag(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      user,
      tenants,
      tenantId,
      anio,
      periodo,
      periodView,
      availablePeriods,
      activePeriod,
      periodsLoading,
      loading,
      setTenantId,
      setPeriodo,
      setAnio,
      setPeriodView,
      selectPeriod,
      setCorte,
      login,
      logout,
      refreshMe,
      refreshPeriods,
      effectiveRole,
      isClientPreviewMode,
      canClientPreview,
      toggleClientPreviewMode,
    }),
    [
      user, tenants, tenantId, anio, periodo, periodView, availablePeriods, activePeriod,
      periodsLoading, loading, setCorte, selectPeriod, login, logout, refreshMe, refreshPeriods,
      effectiveRole, isClientPreviewMode, canClientPreview, toggleClientPreviewMode,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession debe usarse dentro de SessionProvider");
  }
  return ctx;
}
