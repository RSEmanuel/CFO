import { Droplet, Percent, PiggyBank, RefreshCw, ShieldCheck, Target, type LucideIcon } from "lucide-react";
import type { CatalogMetric, MetricCategory } from "@/services/financialEngine";
import type { TranslateFn } from "@/i18n/translate";

/**
 * Ícono de cada pestaña de Salud financiera. Sin color por categoría: verde, ámbar y rojo son solo
 * para estado (AGENTS.md), así que todas las tarjetas van en blanco con detalle cobalto.
 */
export const CATEGORY_META: Record<MetricCategory, { icon: LucideIcon }> = {
  margenes: { icon: Percent },
  retorno: { icon: PiggyBank },
  eficiencia: { icon: RefreshCw },
  liquidez: { icon: Droplet },
  solvencia: { icon: ShieldCheck },
  gestion: { icon: Target },
};

export const HIGHLIGHT_KEYS = [
  "ebitdaMargin",
  "netMargin",
  "roic",
  "roe",
  "assetTurnover",
  "currentRatio",
  "operatingLeverage",
  "revenueGrowth",
] as const;

const INVERTED_TREND_KEYS = new Set([
  "effectiveTaxRate",
  "nwcOfRevenue",
  "sgaOfRevenue",
  "daOfRevenue",
  "ccc",
  "dso",
  "dio",
  "netDebtToEbitda",
  "liabilityRatio",
  "debtRatio",
  "costOfDebt",
  "debtToRevenue",
  "wacc",
]);

export function isImprovement(metric: CatalogMetric): boolean | null {
  if (metric.deltaPct == null || metric.deltaPct === 0) {
    return null;
  }
  return INVERTED_TREND_KEYS.has(metric.key) ? metric.deltaPct < 0 : metric.deltaPct > 0;
}

export function formatCatalogMetric(metric: CatalogMetric, t: TranslateFn): string {
  if (metric.value == null) {
    return t("common.na");
  }
  if (metric.key === "cashRunwayMonths") {
    return t("common.months", { value: metric.value.toFixed(1) });
  }
  if (metric.unit === "pct") {
    return `${metric.value.toFixed(1)}%`;
  }
  if (metric.unit === "days") {
    return t("common.days", { value: metric.value.toFixed(1) });
  }
  if (metric.unit === "score") {
    return metric.value.toFixed(0);
  }
  return `${metric.value.toFixed(2)}x`;
}
