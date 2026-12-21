"use client";

import { ExpandableShell } from "@/components/charts/ExpandableChartCard";
import { FavoriteStarButton } from "@/components/favorites/favorite-star-button";
import { RESULTADOS_FAVORITE } from "@/services/favoritesRegistry";
import { useLocale } from "@/context/LocaleContext";
import { monthLabelKey } from "@/i18n/format";
import { CHART, CHART_AXIS, CHART_CLEAN, CHART_TOOLTIP, CHART_VALUE_LABEL } from "@/lib/chart-theme";
import type { EbitdaTtmPoint } from "@/services/estadoOperativoTtm";
import { formatCompactAxis, formatMxn } from "@/services/money";
import {
  Bar,
  BarChart,
  LabelList,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { cn } from "@/lib/utils";

/**
 * EBITDA vs EBIT — barras agrupadas TTM (tab Estado Operativo, arriba de la
 * tabla del ER). Misma fuente canónica que la tabla (`computeErBuckets`), así
 * que el mes seleccionado en el filtro cuadra con el renglón EBIT/EBITDA.
 *
 * Colores: EBITDA pizarra `#334155`, EBIT terracota `#C25E38`.
 * Negativos se leen por el eje (barra hacia abajo), sin fill condicional.
 */

// EBITDA en cobalto pleno y EBIT en cobalto claro (estilo limpio; antes EBITDA iba en tinta).
const COLOR_EBITDA = "var(--cifra-brand)";
const COLOR_EBIT = "color-mix(in srgb, var(--cifra-brand) 42%, var(--cifra-surface))";

type ChartRow = EbitdaTtmPoint & { mesLabel: string };

const TOOLTIP_STYLE = { ...CHART_TOOLTIP, fontSize: 13 } as const;

function TtmTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartRow }>;
}) {
  const { t } = useLocale();
  const point = payload?.[0]?.payload;
  if (!active || !point) {
    return null;
  }
  return (
    <div style={TOOLTIP_STYLE} className="px-3 py-2">
      <p className="font-medium text-foreground">{point.mesLabel}</p>
      <div className="mt-1 space-y-0.5 financial-nums">
        <p className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COLOR_EBITDA }} />
          EBITDA: <strong>{formatMxn(point.ebitda)}</strong>
        </p>
        <p className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COLOR_EBIT }} />
          EBIT: <strong>{formatMxn(point.ebit)}</strong>
        </p>
        <p className="text-muted-foreground">
          {t("resultados.operativo.ttm.tooltipDa")}: {formatMxn(point.da)}
        </p>
        <p className="text-muted-foreground">
          {t("resultados.operativo.ttm.tooltipMargin")}:{" "}
          {point.margenEbitda == null ? t("resultados.opex.na") : `${point.margenEbitda.toFixed(1)}%`}
        </p>
      </div>
    </div>
  );
}

export function EbitdaEbitTtmChart({
  ttm,
}: {
  ttm: EbitdaTtmPoint[];
}) {
  const narrow = useNarrowScreen();
  const { t } = useLocale();

  const data: ChartRow[] = ttm.map((point) => ({
    ...point,
    mesLabel: `${t(monthLabelKey(point.mes - 1)).slice(0, 3)}-${String(point.anio).slice(-2)}`,
  }));

  if (data.every((point) => !point.hasData)) {
    return null;
  }

  return (
    <ExpandableShell className="p-6">
      {(toggle, expanded) => (
        <>
          <div className="flex items-start justify-between gap-3 pr-10">
            <h3 className="font-sans text-xl font-semibold text-foreground">{t("resultados.operativo.ttm.title")}</h3>
            <div className="flex shrink-0 items-center gap-1">
              <FavoriteStarButton widgetId={RESULTADOS_FAVORITE.ebitdaEbitTtm} label={t("resultados.operativo.ttm.title")} />
              {toggle}
            </div>
          </div>
          <div className={cn("mt-4 w-full min-w-0", expanded ? "min-h-0 flex-1" : "h-[320px]")}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} barCategoryGap="22%" barGap={3} margin={{ top: 24, right: 16, left: 8, bottom: 4 }}>
                <XAxis
                  dataKey="mesLabel"
                  interval={narrow ? "preserveStartEnd" : 0}
                  minTickGap={narrow ? 12 : 5}
                  tick={{ fill: CHART_AXIS.tick, fontSize: 12 }}
                  axisLine={{ stroke: CHART_CLEAN.baseline, strokeWidth: 1.2 }}
                  tickLine={false}
                />
                {/* En pantallas anchas cada barra lleva su cifra: sin eje Y. En celular vuelve el eje. */}
                <YAxis
                  hide={!narrow}
                  width={64}
                  tick={{ fill: CHART_AXIS.tick, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value: number) => formatCompactAxis(value)}
                />
                <Tooltip cursor={{ fill: "color-mix(in srgb, var(--cifra-ink) 4%, transparent)" }} content={<TtmTooltip />} />
                <Legend
                  formatter={(value: string) =>
                    value === "ebitda" ? t("resultados.operativo.ttm.seriesEbitda") : t("resultados.operativo.ttm.seriesEbit")
                  }
                  wrapperStyle={{ fontSize: 12 }}
                />
                <ReferenceLine y={0} stroke="var(--cifra-ink-3)" strokeDasharray="3 3" />
                <Bar dataKey="ebitda" fill={COLOR_EBITDA} radius={CHART_CLEAN.barRadius} isAnimationActive={false}>
                  {narrow ? null : (
                    <LabelList dataKey="ebitda" position="top" formatter={(value: unknown) => formatCompactAxis(Number(value))} {...CHART_VALUE_LABEL} fontSize={10} />
                  )}
                </Bar>
                <Bar dataKey="ebit" fill={COLOR_EBIT} radius={CHART_CLEAN.barRadius} isAnimationActive={false}>
                  {narrow ? null : (
                    <LabelList dataKey="ebit" position="top" formatter={(value: unknown) => formatCompactAxis(Number(value))} {...CHART_VALUE_LABEL} fontSize={10} />
                  )}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </ExpandableShell>
  );
}
