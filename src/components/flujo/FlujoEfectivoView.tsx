"use client";

import { ChartErrorBoundary } from "@/components/chart-error-boundary";
import { ExpandableShell, useChartExpanded } from "@/components/charts/ExpandableChartCard";
import { DataEmptyState } from "@/components/data-empty-state";
import { FavoriteStarButton } from "@/components/favorites/favorite-star-button";
import { FlujoEfectivoSankey } from "@/components/flujo/FlujoEfectivoSankey";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/context/LocaleContext";
import { cn } from "@/lib/utils";
import { useFlujoEfectivo } from "@/hooks/use-flujo-efectivo";
import { CHART, CHART_CLEAN, CHART_VALUE_LABEL, WATERFALL_TONE, waterfallFigureColor } from "@/lib/chart-theme";
import { etiquetaFlujoCategoria } from "@/i18n/flujoCategoria";
import type { Locale } from "@/i18n/config";
import type { TranslateFn } from "@/i18n/translate";
import type { FlujoEfectivoPeriodo, FlujoLinea } from "@/services/flujoEfectivo";
import { sankeyChartHeight } from "@/components/flujo/sankeyLayout";
import { formatAxisTick, formatMxn, type DisplayUnits } from "@/services/money";
import { useMemo, useState } from "react";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type FlujoEfectivoViewProps = {
  periodo: string;
  units: DisplayUnits;
};

function lineaLabel(linea: FlujoLinea, t: TranslateFn, locale: Locale): string {
  if (linea.labelKey) return t(linea.labelKey);
  return etiquetaFlujoCategoria(linea.categoriaKey, linea.label, t, locale);
}

function FlujoEfectivoWaterfallFallback({
  data,
  units,
}: {
  data: FlujoEfectivoPeriodo;
  units: DisplayUnits;
}) {
  const { t } = useLocale();
  const expanded = useChartExpanded();
  const rows = [
    { name: t("flujo.efectivo.saldoInicial"), base: 0, amount: data.saldoInicial, kind: "total" },
    {
      name: t("flujo.efectivo.ingresos"),
      base: data.saldoInicial,
      amount: data.totalIngresos,
      kind: "increase",
    },
    {
      name: t("flujo.efectivo.egresos"),
      base: data.saldoFinal,
      amount: data.totalEgresos,
      kind: "decrease",
    },
    { name: t("flujo.efectivo.saldoFinal"), base: 0, amount: data.saldoFinal, kind: "total" },
  ];
  // Entra dinero en verde, sale en rojo; un saldo negativo también va en rojo.
  const colorOf = (kind: string, amount: number) =>
    kind === "increase"
      ? WATERFALL_TONE.gain
      : kind === "decrease" || amount < 0
        ? WATERFALL_TONE.loss
        : WATERFALL_TONE.profit;
  return (
    <ResponsiveContainer width="100%" height={expanded ? "100%" : 380}>
      <BarChart data={rows} margin={{ top: 28, right: 24, bottom: 8, left: 8 }}>
        <XAxis
          dataKey="name"
          tick={{ fill: CHART.mute, fontSize: 13, fontWeight: 500 }}
          tickLine={false}
          axisLine={{ stroke: CHART_CLEAN.baseline, strokeWidth: 1.2 }}
          interval={0}
        />
        {/* Sin eje Y: cada paso lleva su cifra. */}
        <YAxis hide />
        <Tooltip
          cursor={{ fill: "rgba(26,25,21,0.04)" }}
          formatter={(value, name) =>
            name === "amount"
              ? [
                  <span key="monto" className="financial-nums" style={{ color: waterfallFigureColor(Number(value), "inherit") }}>
                    {formatMxn(Number(value))}
                  </span>,
                  t("flujo.efectivo.monto"),
                ]
              : null
          }
        />
        <Bar dataKey="base" stackId="wf" fill="transparent" isAnimationActive={false} />
        <Bar dataKey="amount" stackId="wf" radius={CHART_CLEAN.barRadius} isAnimationActive={false}>
          <LabelList
            dataKey="amount"
            position="top"
            formatter={(value: unknown) => formatAxisTick(Number(value), units)}
            {...CHART_VALUE_LABEL}
            fontSize={12}
          />
          {rows.map((row) => (
            <Cell key={row.kind + row.name} fill={colorOf(row.kind, row.amount)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function FlujoEfectivoView({ periodo, units }: FlujoEfectivoViewProps) {
  const { t, locale } = useLocale();
  const { data, loading, error } = useFlujoEfectivo(periodo);
  const [excluirTraspasos, setExcluirTraspasos] = useState(true);

  const chartLineas = useMemo(() => {
    if (!data) {
      return { ingresos: [] as FlujoLinea[], egresos: [] as FlujoLinea[] };
    }
    const filter = (lineas: FlujoLinea[]) =>
      excluirTraspasos ? lineas.filter((linea) => !linea.esTraspaso) : lineas;
    return {
      ingresos: filter(data.data.ingresos).map((linea) => ({
        ...linea,
        label: lineaLabel(linea, t, locale),
      })),
      egresos: filter(data.data.egresos).map((linea) => ({
        ...linea,
        label: lineaLabel(linea, t, locale),
      })),
    };
  }, [data, excluirTraspasos, t, locale]);

  if (loading) {
    return (
      <Card>
        <CardContent className="py-10 text-sm text-muted-foreground">{t("common.loading")}</CardContent>
      </Card>
    );
  }
  if (error) {
    return (
      <Card>
        <CardContent className="py-10 text-sm text-destructive">{error}</CardContent>
      </Card>
    );
  }
  if (!data) {
    return (
      <DataEmptyState
        title={t("flujo.efectivo.emptyTitle")}
        message={t("flujo.efectivo.emptyMessage")}
      />
    );
  }

  const flujo = data.data;
  const hasTraspasos = flujo.traspasos > 0;
  const sideNodes = Math.max(chartLineas.ingresos.length, chartLineas.egresos.length);

  return (
    <ExpandableShell className="w-full">
      {(toggle, expanded) => (
        <>
          <CardHeader className="flex flex-col items-start justify-between gap-4 space-y-0 pr-10 sm:flex-row">
            <div>
              <CardTitle>{t("flujo.efectivo.mapaTitle")}</CardTitle>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <FavoriteStarButton widgetId="chart-sankey" label={t("flujo.efectivo.mapaTitle")} />
              {hasTraspasos ? (
                <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={excluirTraspasos}
                    onChange={(event) => setExcluirTraspasos(event.target.checked)}
                    className="h-4 w-4 accent-[var(--cifra-brand)]"
                  />
                  {t("flujo.efectivo.excluirTraspasos")}
                </label>
              ) : null}
              {toggle}
            </div>
          </CardHeader>
          <CardContent className={cn(expanded && "flex min-h-0 flex-1 flex-col")}>
            <div
              className={cn("w-full", expanded ? "min-h-0 flex-1" : "min-h-[540px]")}
              style={expanded ? undefined : { height: sankeyChartHeight(sideNodes) }}
            >
              <ChartErrorBoundary fallback={<FlujoEfectivoWaterfallFallback data={flujo} units={units} />}>
                {chartLineas.ingresos.length > 0 && chartLineas.egresos.length > 0 ? (
                  <FlujoEfectivoSankey
                    ingresos={chartLineas.ingresos}
                    egresos={chartLineas.egresos}
                    units={units}
                  />
                ) : (
                  <FlujoEfectivoWaterfallFallback data={flujo} units={units} />
                )}
              </ChartErrorBoundary>
            </div>
          </CardContent>
        </>
      )}
    </ExpandableShell>
  );
}
