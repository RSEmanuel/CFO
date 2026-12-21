"use client";

import { ExpandableShell } from "@/components/charts/ExpandableChartCard";
import { FavoriteStarButton } from "@/components/favorites/favorite-star-button";
import { useLocale } from "@/context/LocaleContext";
import { CHART_AXIS, CHART_FONT, CHART_TOOLTIP } from "@/lib/chart-theme";
import { cn } from "@/lib/utils";
import {
  periodLabel,
  trailingMonthlyRows,
  TREND_WINDOW_MONTHS,
  type MonthlyFinancials,
} from "@/services/financialDataTransformer";
import { formatAxisTick, formatCompactAxis, formatMxn, type DisplayUnits } from "@/services/money";
import { useMemo } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useNarrowScreen } from "@/hooks/use-narrow-screen";
import { useEtiquetaPeriodo } from "@/hooks/use-etiqueta-periodo";
import { brechaPct, trendScale } from "@/lib/tendenciaEscala";

type TendenciaIngresosCostosChartProps = {
  rows: MonthlyFinancials[];
  units: DisplayUnits;
  endPeriod?: string;
};

type TrendDatum = {
  label: string;
  ingreso: number | null;
  costo: number | null;
  /** [costo, ingreso]: la franja de lo que queda después del costo. */
  brecha: [number, number] | null;
};

/**
 * Series en tinta y grafito: el rojo y el verde quedan para decir si algo va bien o mal,
 * no para distinguir líneas. La franja cobalto es lo que queda de cada venta después del costo.
 */
const INGRESO_LINE = "var(--cifra-ink)";
const COSTO_LINE = "var(--cifra-ink-3)";
const BRECHA_FILL = "color-mix(in srgb, var(--cifra-brand) 14%, transparent)";
const BRECHA_SWATCH = "color-mix(in srgb, var(--cifra-brand) 28%, transparent)";

const CHART_MARGIN = { top: 28, right: 24, left: 8, bottom: 8 } as const;

function finite(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function LastPointLabel({
  x,
  y,
  index,
  value,
  lastIndex,
  below,
}: {
  x?: number | string;
  y?: number | string;
  index?: number;
  value?: number | string | null;
  lastIndex: number;
  below?: boolean;
}) {
  const numeric = typeof value === "number" ? value : Number(value);
  if (index !== lastIndex || x == null || y == null || !Number.isFinite(numeric)) {
    return null;
  }
  return (
    <text
      x={Number(x) - 8}
      y={Number(y) + (below ? 20 : -12)}
      textAnchor="end"
      fill="var(--cifra-ink)"
      fontSize={13}
      fontWeight={500}
      fontFamily="var(--cifra-font-mono)"
      stroke="var(--cifra-surface)"
      strokeWidth={4}
      paintOrder="stroke fill"
      style={{ pointerEvents: "none", fontVariantNumeric: "tabular-nums" }}
    >
      {formatCompactAxis(numeric)}
    </text>
  );
}

function lastDot(lastIndex: number, color: string) {
  // Solo el último mes lleva punto: el resto se lee al pasar el cursor.
  function LastDot(props: { cx?: number; cy?: number; index?: number }) {
    const { cx, cy, index } = props;
    if (index !== lastIndex || cx == null || cy == null) {
      return <g key={`dot-${index}`} />;
    }
    return (
      <circle key={`dot-${index}`} cx={cx} cy={cy} r={4.5} fill="var(--cifra-surface)" stroke={color} strokeWidth={2} />
    );
  }
  return LastDot;
}

function TrendTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ payload?: TrendDatum }>;
  label?: string;
}) {
  const { t } = useLocale();
  const datum = payload?.[0]?.payload;
  if (!active || !datum) {
    return null;
  }
  const pct = brechaPct(datum.ingreso, datum.costo);
  const gap = finite(datum.ingreso) && finite(datum.costo) ? datum.ingreso - datum.costo : null;
  const rows: Array<[string, string, string]> = [
    [t("resultados.income"), finite(datum.ingreso) ? formatMxn(datum.ingreso) : t("common.na"), INGRESO_LINE],
    [t("resultados.cost"), finite(datum.costo) ? formatMxn(datum.costo) : t("common.na"), COSTO_LINE],
    [
      t("widgets.trendGap"),
      gap == null ? t("common.na") : `${formatMxn(gap)}${pct == null ? "" : ` · ${pct.toFixed(0)}%`}`,
      BRECHA_SWATCH,
    ],
  ];
  return (
    <div style={CHART_TOOLTIP}>
      <p className="mb-1 text-[13px] font-medium text-muted-foreground">{label}</p>
      {rows.map(([name, value, color]) => (
        <p key={name} className="flex items-center justify-between gap-6 text-sm">
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} aria-hidden />
            {name}
          </span>
          <span className="cifra-num">{value}</span>
        </p>
      ))}
    </div>
  );
}

export function TendenciaIngresosCostosChart({ rows, units, endPeriod }: TendenciaIngresosCostosChartProps) {
  const { t } = useLocale();
  const narrow = useNarrowScreen();
  const etiquetaPeriodo = useEtiquetaPeriodo();
  const data = useMemo<TrendDatum[]>(
    () =>
      trailingMonthlyRows(rows, endPeriod, TREND_WINDOW_MONTHS).map((row) => {
        const ingreso = finite(row.ingreso_total) ? row.ingreso_total : null;
        const costo = finite(row.costo_total) ? row.costo_total : null;
        return {
          label: etiquetaPeriodo(periodLabel(row.periodo)),
          ingreso,
          costo,
          brecha: ingreso != null && costo != null ? [costo, ingreso] : null,
        };
      }),
    [rows, endPeriod, etiquetaPeriodo],
  );
  const scale = useMemo(() => trendScale(data), [data]);

  if (data.length === 0) {
    return null;
  }

  const lastIndex = data.length - 1;
  const last = data[lastIndex];
  const lastGap = finite(last.ingreso) && finite(last.costo) ? last.ingreso - last.costo : null;
  const lastPct = brechaPct(last.ingreso, last.costo);
  const kpis: Array<[string, string]> = [
    [`${t("resultados.income")} · ${last.label}`, finite(last.ingreso) ? formatAxisTick(last.ingreso, units) : t("common.na")],
    [`${t("resultados.cost")} · ${last.label}`, finite(last.costo) ? formatAxisTick(last.costo, units) : t("common.na")],
    [
      t("widgets.trendGap"),
      lastGap == null ? t("common.na") : `${formatAxisTick(lastGap, units)}${lastPct == null ? "" : ` · ${lastPct.toFixed(0)}%`}`,
    ],
  ];

  return (
    <ExpandableShell className="p-6">
      {(toggle, expanded) => (
        <>
          <div className="mb-2 flex flex-wrap items-start justify-between gap-3 pr-10">
            <h2 className="font-sans text-xl font-medium text-foreground">{t("widgets.trendTitle")}</h2>
            <div className="flex items-center gap-2">
              <FavoriteStarButton widgetId="chart-ingresos-costos" label={t("widgets.trendTitle")} />
              {toggle}
            </div>
          </div>
          <dl className="mb-3 flex flex-wrap gap-x-10 gap-y-3">
            {kpis.map(([label, value]) => (
              <div key={label}>
                <dt className="cifra-kpi-label">{label}</dt>
                <dd className="cifra-num mt-1 text-[1.75rem] font-medium leading-tight tracking-tight text-foreground">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <ul className="mb-2 flex flex-wrap items-center gap-5 text-[13px] text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <span className="h-[3px] w-4 rounded-full" style={{ backgroundColor: INGRESO_LINE }} aria-hidden />
              {t("resultados.income")}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-[3px] w-4 rounded-full" style={{ backgroundColor: COSTO_LINE }} aria-hidden />
              {t("resultados.cost")}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm" style={{ backgroundColor: BRECHA_SWATCH }} aria-hidden />
              {t("widgets.trendGap")}
            </li>
          </ul>
          <div className={cn("w-full min-w-0", expanded ? "min-h-0 flex-1" : "h-[320px]")}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={CHART_MARGIN}>
                <CartesianGrid vertical={false} stroke={CHART_AXIS.stroke} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  interval={narrow ? "preserveStartEnd" : 0}
                  minTickGap={narrow ? 12 : 5}
                  tick={{ fill: CHART_AXIS.tick, fontSize: CHART_FONT }}
                  axisLine={{ stroke: CHART_AXIS.stroke }}
                  tickLine={false}
                />
                <YAxis
                  width={64}
                  domain={scale.domain}
                  ticks={scale.ticks}
                  tick={{ fill: CHART_AXIS.tick, fontSize: CHART_FONT }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value: number) => formatAxisTick(value, units)}
                />
                <Tooltip cursor={{ stroke: CHART_AXIS.stroke, strokeWidth: 1 }} content={<TrendTooltip />} />
                <Area
                  type="monotone"
                  dataKey="brecha"
                  stroke="none"
                  fill={BRECHA_FILL}
                  isAnimationActive={false}
                  activeDot={false}
                />
                <Line
                  type="monotone"
                  dataKey="ingreso"
                  name={t("resultados.income")}
                  stroke={INGRESO_LINE}
                  strokeWidth={2.5}
                  dot={lastDot(lastIndex, INGRESO_LINE)}
                  activeDot={{ r: 5, fill: "var(--cifra-surface)", stroke: INGRESO_LINE, strokeWidth: 2 }}
                  isAnimationActive={false}
                >
                  <LabelList dataKey="ingreso" content={<LastPointLabel lastIndex={lastIndex} />} />
                </Line>
                <Line
                  type="monotone"
                  dataKey="costo"
                  name={t("resultados.cost")}
                  stroke={COSTO_LINE}
                  strokeWidth={2}
                  dot={lastDot(lastIndex, COSTO_LINE)}
                  activeDot={{ r: 5, fill: "var(--cifra-surface)", stroke: COSTO_LINE, strokeWidth: 2 }}
                  isAnimationActive={false}
                >
                  <LabelList dataKey="costo" content={<LastPointLabel lastIndex={lastIndex} below />} />
                </Line>
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </ExpandableShell>
  );
}
