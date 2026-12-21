import type { SessionUser } from "@/lib/session-types";
import { ERROR_VIEW_ROLES, USER_ADMIN_ROLES } from "@/auth/rbac";
import { Briefcase, Bug, History, BarChart3, ClipboardCheck, HandCoins, LayoutDashboard, LineChart, Scale, type LucideIcon, Settings, Upload, Wallet } from "lucide-react";

/** Grupo del menú lateral: Tableros · Centro de datos · Administración. */
export type NavGroup = "boards" | "data" | "admin";

export const NAV_GROUPS: ReadonlyArray<{ id: NavGroup; labelKey: string }> = [
  { id: "boards", labelKey: "nav.groupBoards" },
  { id: "data", labelKey: "nav.groupData" },
  { id: "admin", labelKey: "nav.groupAdmin" },
];

export type AppNavItem = {
  href: string;
  labelKey: string;
  icon: LucideIcon;
  group: NavGroup;
  roles?: ReadonlyArray<SessionUser["role"]>;
};

/** Panel de Control primero (puesto de mando de favoritos); Resultados sigue con LineChart. */
export const PRIMARY_NAV: AppNavItem[] = [
  { href: "/dashboard/control", labelKey: "nav.control", icon: LayoutDashboard, group: "boards" },
  { href: "/dashboard/overview", labelKey: "nav.results", icon: LineChart, group: "boards" },
  { href: "/dashboard/posicion-financiera", labelKey: "nav.position", icon: Scale, group: "boards" },
  { href: "/dashboard/flujo", labelKey: "nav.cashflow", icon: Wallet, group: "boards" },
  { href: "/dashboard/cobranza", labelKey: "nav.collections", icon: HandCoins, group: "boards" },
  { href: "/dashboard/metrics", labelKey: "nav.metrics", icon: BarChart3, group: "boards" },
  { href: "/ingesta", labelKey: "nav.ingest", icon: Upload, group: "data", roles: ["ADMIN", "CFO_PARTNER"] },
  // Control interno: historial de cargas, mismos roles que Ingesta.
  { href: "/control-cargas", labelKey: "nav.loadControl", icon: ClipboardCheck, group: "data", roles: ["ADMIN", "CFO_PARTNER"] },
  // Qué pasó: bitácora unificada (personas y cargas) de la empresa abierta, solo para el equipo.
  { href: "/dashboard/que-paso", labelKey: "nav.whatHappened", icon: History, group: "data", roles: USER_ADMIN_ROLES },
];

export const ACCOUNT_NAV: AppNavItem[] = [
  // Escritorio de clientes del equipo: lista de empresas, sus personas y altas.
  { href: "/dashboard/clientes", labelKey: "nav.clients", icon: Briefcase, group: "admin", roles: USER_ADMIN_ROLES },
  { href: "/dashboard/settings", labelKey: "nav.settings", icon: Settings, group: "admin" },
  // Errores del portal: diagnóstico para el equipo, no para clientes.
  { href: "/dashboard/settings/errores", labelKey: "nav.errorLog", icon: Bug, group: "admin", roles: ERROR_VIEW_ROLES },
];

function matchesPath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Activo si la ruta cae bajo el ítem, salvo que otro ítem más específico también coincida
 * (p. ej. /dashboard/settings/errores marca "Errores del portal", no "Configuración").
 */
export function isNavActive(pathname: string, href: string): boolean {
  if (!matchesPath(pathname, href)) {
    return false;
  }
  return ![...PRIMARY_NAV, ...ACCOUNT_NAV].some(
    (item) => item.href !== href && item.href.startsWith(`${href}/`) && matchesPath(pathname, item.href),
  );
}

export function visibleNav(items: AppNavItem[], role: SessionUser["role"] | undefined): AppNavItem[] {
  return items.filter((item) => {
    if (!item.roles) {
      return true;
    }
    return Boolean(role && item.roles.includes(role));
  });
}
