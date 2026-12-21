"use client";

import { useEtiquetaPeriodo } from "@/hooks/use-etiqueta-periodo";
import { CHART, CHART_AXIS, CHART_SERIES, CHART_TOOLTIP, CHART_CLEAN } from "@/lib/chart-theme";
import {
  Bar,
  BarChart,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell,
} from "recharts";

export const HERO_CHART_COLORS = CHART_SERIES;

export const TIME_COMPARE_COLORS = {
  actual: CHART.clay,
  prior: CHART.beigeDeep,
} as const;

export const PROJECTION_LAYER_COLORS = {
  oficial: CHART.beigeDeep,
  estadistica: "var(--cifra-ink)",
  escenario: CHART.clay,
} as const;

export type HeroBarSeries = {
  dataKey: string;
  name?: string;
  fill: string;
  stackId?: string;
};

const TOOLTIP_STYLE = CHART_TOOLTIP;

const LEGEND_STYLE = {
  width: "100%",
  display: "flex",
  flexWrap: "wrap" as const,
  justifyContent: "flex-end",
  gap: 8,
  paddingBottom: 16,
  fontSize: 12,
};

export type HeroBarDatum = Record<string, string | number | null>;

type HeroBarChartProps = {
  data: HeroBarDatum[];
  xKey: string;
  series: HeroBarSeries[];
  yTickFormatter?: (value: number) => string;
  tooltipFormatter?: (value: number | string, name: string) => [string, string];
  legendFormatter?: (value: string) => string;
  chartKey?: string;
  showValueLabels?: boolean;
  valueLabelFormatter?: (value: number, dataKey: string, payload: HeroBarDatum) => string;
  /** Periodo elegido (valor de xKey): su barra va en el color pleno y las demás más claras. */
  selectedXValue?: string;
  /** Tamaño de la cifra sobre cada barra (px). */
  valueLabelSize?: number;
};

/** Barra de un periodo no elegido: el mismo color, más claro. */
function softFill(fill: string): string {
  return `color-mix(in srgb, ${fill} 45%, var(--cifra-surface))`;
}

function segmentValue(payload: HeroBarDatum, dataKey: string): number {
  const raw = payload[dataKey];
  const numeric = typeof raw === "number" ? raw : Number(raw ?? 0);
  return Number.isFinite(numeric) ? numeric : 0;
}

export function HeroBarChart({
  data,
  xKey,
  series,
  yTickFormatter,
  tooltipFormatter,
  legendFormatter,
  chartKey,
  showValueLabels = false,
  valueLabelFormatter,
  selectedXValue,
  valueLabelSize = 12,
}: HeroBarChartProps) {
  const lastStackedIndex = series.reduce((last, item, index) => (item.stackId ? index : last), -1);
  const periodLabel = useEtiquetaPeriodo();

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart key={chartKey} data={data} margin={{ top: showValueLabels ? 32 : 8, right: 8, left: 8, bottom: 0 }}>
        <XAxis
          dataKey={xKey}
          tickFormatter={periodLabel}
          tick={{ fill: CHART_AXIS.tick, fontSize: 12 }}
          axisLine={{ stroke: CHART_CLEAN.baseline, strokeWidth: 1.2 }}
          tickLine={false}
        />
        {/* Con cifras sobre las barras no hace falta eje Y (estilo limpio). */}
        <YAxis
          hide={showValueLabels}
          width={64}
          tick={{ fill: CHART_AXIS.tick, fontSize: 12 }}
          axisLine={false}
          tickLine={false}
          tickFormatter={yTickFormatter}
        />
        <Tooltip
          cursor={{ fill: "color-mix(in srgb, var(--cifra-ink) 4%, transparent)" }}
          contentStyle={TOOLTIP_STYLE}
          labelFormatter={periodLabel}
          formatter={
            tooltipFormatter
              ? (value, name) => tooltipFormatter(value as number | string, String(name))
              : undefined
          }
        />
        <Legend
          verticalAlign="top"
          align="right"
          iconType="circle"
          wrapperStyle={LEGEND_STYLE}
          formatter={legendFormatter}
        />
        {series.map((item, index) => {
          const isStacked = Boolean(item.stackId);
          const roundTop = !isStacked || index === lastStackedIndex;
          return (
            <Bar
              key={item.dataKey}
              dataKey={item.dataKey}
              name={item.name ?? item.dataKey}
              stackId={item.stackId}
              fill={item.fill}
              radius={roundTop ? CHART_CLEAN.barRadius : [0, 0, 0, 0]}
              maxBarSize={80}
            >
              {selectedXValue
                ? data.map((datum, datumIndex) => (
                    <Cell
                      key={`${item.dataKey}-${datumIndex}`}
                      fill={String(datum[xKey]) === selectedXValue ? item.fill : softFill(item.fill)}
                    />
                  ))
                : null}
              {showValueLabels && !isStacked ? (
                <LabelList
                  position="top"
                  fill="var(--cifra-ink-2)"
                  fontSize={valueLabelSize}
                  style={{ fontFamily: "var(--cifra-font-mono)", fontVariantNumeric: "tabular-nums" }}
                  valueAccessor={(entry) => {
                    const payload = (entry.payload ?? {}) as HeroBarDatum;
                    const raw = payload[item.dataKey];
                    const numeric = typeof raw === "number" ? raw : Number(raw ?? 0);
                    if (valueLabelFormatter) {
                      return valueLabelFormatter(Number.isFinite(numeric) ? numeric : 0, item.dataKey, payload);
                    }
                    return Number.isFinite(numeric) ? String(numeric) : "";
                  }}
                />
              ) : null}
              {showValueLabels && isStacked ? (
                <LabelList
                  position="top"
                  fill="var(--cifra-ink-2)"
                  fontSize={valueLabelSize}
                  className="financial-nums"
                  style={{ fontWeight: 600, fontFamily: "var(--cifra-font-mono)", fontVariantNumeric: "tabular-nums" }}
                  valueAccessor={(entry) => {
                    const payload = (entry.payload ?? {}) as HeroBarDatum;
                    // Una sola cifra por pila: la lleva la serie más alta con valor en esa barra.
                    // Si siempre fuera la última serie, una barra con ese segmento vacío quedaría sin total.
                    const stack = series.filter((other) => other.stackId === item.stackId);
                    const topKey = [...stack].reverse().find((other) => segmentValue(payload, other.dataKey) !== 0)?.dataKey;
                    if (topKey !== item.dataKey) return "";
                    const total = stack.reduce((sum, other) => sum + segmentValue(payload, other.dataKey), 0);
                    if (total === 0) return "";
                    return valueLabelFormatter ? valueLabelFormatter(total, item.dataKey, payload) : String(total);
                  }}
                />
              ) : null}
            </Bar>
          );
        })}
      </BarChart>
    </ResponsiveContainer>
  );
}
