"use client";

import { FavoriteCharts } from "@/components/charts/chart-registry";
import { CatalogMetricCard } from "@/components/metrics/catalog-metric-card";
import { HIGHLIGHT_KEYS } from "@/components/metrics/catalog-presenter";
import { renderModuleFavoriteMetric } from "@/components/metrics/module-metric-favorites";
import {
  MetricsFilterBar,
  type MetricsFilters,
} from "@/components/metrics/metrics-filter-bar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDashboardData } from "@/context/DashboardDataContext";
import { useLocale } from "@/context/LocaleContext";
import { useSession } from "@/context/SessionContext";
import { monthLabelKey } from "@/i18n/format";
import { useFavorites } from "@/context/FavoritesContext";
import { useMetricsCatalog } from "@/hooks/use-metrics-catalog";
import type { CatalogMetric, MetricCategory } from "@/services/financialEngine";
import { AlertCircle, Info, RefreshCw, Star } from "lucide-react";
import { useMemo, useState } from "react";

const CATEGORY_ORDER: MetricCategory[] = [
  "margenes",
  "retorno",
  "eficiencia",
  "liquidez",
  "solvencia",
  "gestion",
];

const INITIAL_FILTERS: MetricsFilters = {
  temporalidad: "month",
  comparable: "mom",
  currency: "mxn",
  units: "exact",
  analysis: "pct",
};

function MetricsGrid({
  metrics,
  comparable,
}: {
  metrics: CatalogMetric[];
  comparable: MetricsFilters["comparable"];
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {metrics.map((metric) => (
        <CatalogMetricCard key={metric.id} metric={metric} comparable={comparable} />
      ))}
    </div>
  );
}

/** Encabezado de sección: «Tus favoritas | Nov-2026», como el de las tarjetas de Resultados. */
function SectionHeading({ title }: { title: string }) {
  const { t } = useLocale();
  const { anio, periodo } = useSession();
  return (
    <div className="flex items-center gap-2.5">
      <h3 className="text-xl font-bold text-foreground">{title}</h3>
      <span className="cifra-num border-l border-border pl-2.5 text-[15px] text-muted-foreground">
        {`${t(monthLabelKey(periodo - 1)).slice(0, 3)}-${anio}`}
      </span>
    </div>
  );
}

function CatalogSkeleton() {
  const { t } = useLocale();
  return (
    <div className="grid gap-4 lg:grid-cols-2" aria-label={t("metrics.loading")}>
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex h-[150px] animate-pulse overflow-hidden rounded-card border bg-card shadow-[var(--shadow-card)]">
          <div className="cifra-metric-side w-20 sm:w-[104px]" />
          <div className="flex-1 p-5">
            <div className="h-8 w-1/4 rounded bg-muted" />
            <div className="mt-3 h-4 w-3/5 rounded bg-muted" />
            <div className="mt-8 h-6 w-2/5 rounded-full bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MetricsCatalog() {
  const { t } = useLocale();
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const { data, loading, error, retry } = useMetricsCatalog(filters.comparable);
  const { favoriteMetricIds, favoriteChartIds } = useFavorites();
  const dashboard = useDashboardData();

  const allMetrics = useMemo(
    () => (data ? CATEGORY_ORDER.flatMap((category) => data.categories[category]) : []),
    [data],
  );
  const catalogByKey = useMemo(() => new Map(allMetrics.map((metric) => [metric.key, metric])), [allMetrics]);
  const highlights = useMemo(
    () =>
      HIGHLIGHT_KEYS.map((key) => catalogByKey.get(key)).filter((metric): metric is CatalogMetric => Boolean(metric)),
    [catalogByKey],
  );

  const favoriteCatalog = favoriteMetricIds
    .map((id) => catalogByKey.get(id))
    .filter((metric): metric is CatalogMetric => Boolean(metric));
  const favoriteModuleIds = favoriteMetricIds.filter((id) => id.startsWith("metric:"));
  const hasCustomMetrics = favoriteCatalog.length > 0 || favoriteModuleIds.length > 0;
  const hasCustomCharts = favoriteChartIds.length > 0;

  const limitations = [
    filters.temporalidad !== "month"
      ? t("metrics.limitationPeriod")
      : null,
    filters.currency === "usd"
      ? t("metrics.limitationCurrency")
      : null,
    filters.units !== "exact" || filters.analysis === "amount"
      ? t("metrics.limitationUnits")
      : null,
  ].filter((message): message is string => Boolean(message));

  return (
    <div className="metrics-page space-y-5">
      {/* La cuenta de métricas va junto al título: a la derecha la tapaban los botones del encabezado. */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <div>
          <p className="cifra-page-title">{t("nav.metrics")}</p>
        </div>
        {data ? (
          <span className="w-fit rounded-full border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
            {t("metrics.available", {
              count: allMetrics.filter((metric) => metric.value != null).length,
              total: allMetrics.length,
            })}
          </span>
        ) : null}
      </div>

      <MetricsFilterBar filters={filters} onChange={setFilters} />

      {limitations.length > 0 ? (
        <div className="rounded-card border border-category-efficiencyFg/25 bg-category-efficiency px-4 py-3 text-sm text-category-efficiencyInk">
          {limitations.map((message) => (
            <p key={message} className="flex gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              {message}
            </p>
          ))}
        </div>
      ) : null}

      {error ? (
        <div className="flex flex-col items-start gap-3 rounded-card border border-desfavorable/20 bg-category-solvency p-5 text-desfavorable">
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-5 w-5" />
            {t("metrics.loadError")}
          </div>
          <p className="text-sm">{error}</p>
          <Button variant="outline" size="sm" onClick={retry}>
            <RefreshCw className="h-4 w-4" />
            {t("metrics.retry")}
          </Button>
        </div>
      ) : loading ? (
        <CatalogSkeleton />
      ) : data ? (
        <Tabs defaultValue="highlights">
          <div className="overflow-x-auto pb-1">
            <TabsList className="min-w-max flex-nowrap">
              <TabsTrigger value="highlights">{t("metrics.highlights")}</TabsTrigger>
              {CATEGORY_ORDER.map((category) => (
                <TabsTrigger key={category} value={category}>
                  {t(`metrics.categories.${category}`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <TabsContent value="highlights" className="space-y-8">
            {!hasCustomMetrics ? (
              <>
                <p className="flex items-start gap-2 text-sm text-muted-foreground">
                  <Star className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {t("metrics.customizeHelp")}
                </p>
                <SectionHeading title={t("metrics.highlights")} />
                <MetricsGrid metrics={highlights} comparable={filters.comparable} />
              </>
            ) : (
              <div className="space-y-4">
                <SectionHeading title={t("metrics.favorites")} />
                <div className="grid gap-4 lg:grid-cols-2">
                  {favoriteMetricIds.map((id) => {
                    const catalog = catalogByKey.get(id);
                    if (catalog) {
                      return <CatalogMetricCard key={id} metric={catalog} comparable={filters.comparable} />;
                    }
                    return <div key={id}>{renderModuleFavoriteMetric(id, dashboard.pack, dashboard.loading, t)}</div>;
                  })}
                </div>
              </div>
            )}
            {hasCustomCharts ? (
              <FavoriteCharts ids={favoriteChartIds} pack={dashboard.pack} loading={dashboard.loading} />
            ) : null}
          </TabsContent>
          {CATEGORY_ORDER.map((category) => (
            <TabsContent key={category} value={category}>
              <MetricsGrid metrics={data.categories[category]} comparable={filters.comparable} />
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        <div className="rounded-card border bg-card p-8 text-center text-sm text-muted-foreground">
          {t("metrics.none")}
        </div>
      )}
    </div>
  );
}
