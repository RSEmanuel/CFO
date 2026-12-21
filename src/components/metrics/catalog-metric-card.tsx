"use client";

import {
  CATEGORY_META,
  formatCatalogMetric,
  isImprovement,
} from "@/components/metrics/catalog-presenter";
import { FavoriteStar } from "@/components/favorites/favorite-star";
import { InfoDialog } from "@/components/ui/info-dialog";
import { cn } from "@/lib/utils";
import { useLocale } from "@/context/LocaleContext";
import type { CatalogMetric } from "@/services/financialEngine";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

type CatalogMetricCardProps = {
  metric: CatalogMetric;
  comparable: "mom" | "yoy";
};

export function CatalogMetricCard({ metric, comparable }: CatalogMetricCardProps) {
  const { t } = useLocale();
  const CategoryIcon = CATEGORY_META[metric.category].icon;
  const improved = isImprovement(metric);
  const deltaLabel = t(comparable === "yoy" ? "resultados.vsPreviousYear" : "resultados.vsPreviousMonth");

  // Tarjeta horizontal: ícono de la pestaña a la izquierda; cifra, pregunta, nombre y píldoras a la derecha.
  return (
    <article className="group relative flex min-h-[150px] overflow-hidden rounded-card border bg-card shadow-[var(--shadow-card)] transition duration-200 hover:-translate-y-0.5">
      <div className="cifra-metric-side flex w-20 shrink-0 items-center justify-center text-primary sm:w-[104px]">
        <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-card shadow-[var(--shadow-card)] sm:h-14 sm:w-14">
          <CategoryIcon className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={1.8} aria-hidden />
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col px-4 py-4 sm:px-5">
        {/* La estrella se coloca sola en la esquina (absolute right-3 top-3); la info va a su izquierda. */}
        <FavoriteStar kind="metric" id={metric.key} label={t(`metrics.${metric.key}.name`)} />
        <div className="absolute right-12 top-3.5">
          <MetricInfoDialog metricKey={metric.key} />
        </div>

        <p className="financial-nums cifra-num pr-16 text-3xl font-bold leading-tight text-foreground">
          {formatCatalogMetric(metric, t)}
        </p>
        <h3 className="mt-1.5 pr-4 text-[15px] font-semibold leading-snug text-foreground">
          {t(`metrics.${metric.key}.question`)}
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{t(`metrics.${metric.key}.name`)}</p>

        <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            {t(`metrics.categories.${metric.category}`)}
          </span>
          {metric.value == null ? (
            // Sin dato: el motivo. Nunca un 0.
            <span
              className={cn(
                "inline-block rounded-2xl px-2.5 py-1 text-xs",
                metric.nullReason === "negativeCapital"
                  ? "bg-desfavorable/10 text-desfavorable"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {t(`metrics.nullReasons.${metric.nullReason ?? "unknown"}`)}
            </span>
          ) : metric.deltaPct == null ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
              <Minus className="h-3.5 w-3.5" />
              {t("metrics.noComparable")}
            </span>
          ) : (
            <span
              className={cn(
                "cifra-num inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                improved === true && "bg-favorable/10 text-favorable",
                improved === false && "bg-desfavorable/10 text-desfavorable",
                improved == null && "bg-muted text-muted-foreground",
              )}
            >
              {metric.deltaPct > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
              {metric.deltaPct > 0 ? "+" : ""}
              {metric.deltaPct.toFixed(1)}% {deltaLabel}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

function MetricInfoDialog({ metricKey }: { metricKey: string }) {
  const { t } = useLocale();
  const help = t(`metrics.${metricKey}.help`);
  if (help.startsWith("metrics.")) return null;

  return (
    <InfoDialog
      title={t(`metrics.${metricKey}.question`)}
      body={help}
      ariaLabel={t("metrics.infoAriaLabel")}
    />
  );
}
