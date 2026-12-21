"use client";

import { ExpandableShell } from "@/components/charts/ExpandableChartCard";
import { CHART, CHART_AXIS, CHART_CLEAN, CHART_TOOLTIP, CHART_VALUE_LABEL } from "@/lib/chart-theme";
import { useLocale } from "@/context/LocaleContext";
import { cn } from "@/lib/utils";
import { periodLabel } from "@/services/financialDataTransformer";
import {
  buildFlujosPorActividad,
  type FlujoActividadFamily,
  type FlujoMensual,
} from "@/services/flujoTransformer";
import { formatAxisTick, type DisplayUnits } from "@/services/money";
import { useMemo } from "react";
import { Bar, BarChart, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const TOOLTIP_STYLE = CHART_TOOLTIP;

function signedTick(value: number, units: DisplayUnits): string {
  const tick = formatAxisTick(Math.abs(value), units);
  if (value > 0) {
    return `+${tick}`;
  }
  if (value < 0) {
    return `-${tick}`;
  }
  return tick;
}

function DeltaRow({ label, delta, units }: { label: string; delta: number | null; units: DisplayUnits }) {
  if (delta == null) {
    return (
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="financial-nums text-foreground">—</span>
      </div>
    );
  }
  const favorable = delta > 0;
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="flex items-center gap-2 text-muted-foreground">
        <span
          className={cn("inline-block h-2 w-2 shrink-0 rounded-full", favorable ? "" : "bg-desfavorable")}
          style={favorable ? { backgroundColor: "var(--cifra-good)" } : undefined}
          aria-hidden
        />
        {label}
      </span>
      <span className="financial-nums text-foreground">{signedTick(delta, units)}</span>
    </div>
  );
}

function ActividadCard({ family, periodo, units }: { family: FlujoActividadFamily; periodo: string; units: DisplayUnits }) {
  const { t } = useLocale();
  const familyTitle = family.titleKey ? t(family.titleKey) : family.title;
  const insight =
    family.vsMesAnterior == null
      ? null
      : t("flujo.flowChange", {
          activity: familyTitle.toLowerCase(),
          verb: t(family.vsMesAnterior > 0 ? "flujo.increased" : "flujo.decreased"),
          value: formatAxisTick(Math.abs(family.vsMesAnterior), units),
        });

  return (
    <ExpandableShell className="p-5">
      {(toggle, expanded) => (
        <>
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-sans text-lg font-semibold text-foreground">{familyTitle}</h3>
            {toggle}
          </div>
          <div className={cn("mt-4 flex flex-col gap-6 lg:flex-row", expanded && "flex-1")}>
            <div className={cn("min-w-0 lg:w-[65%]", expanded && "flex flex-1 flex-col")}>
              <div className={cn("w-full", expanded ? "min-h-[240px] flex-1" : "h-[240px]")}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={family.points} margin={{ top: 22, right: 8, left: 8, bottom: 0 }}>
                    <XAxis
                      dataKey="label"
                      tick={{ fill: CHART_AXIS.tick, fontSize: 12 }}
                      axisLine={{ stroke: CHART_CLEAN.baseline, strokeWidth: 1.2 }}
                      tickLine={false}
                    />
                    {/* Sin eje Y: cada barra lleva su cifra; si hay meses negativos, se marca el cero. */}
                    <YAxis hide />
                    {family.points.some((point) => point.value < 0) ? (
                      <ReferenceLine y={0} stroke="var(--cifra-ink-3)" strokeDasharray="3 3" />
                    ) : null}
                    <Tooltip
                      cursor={{ fill: "color-mix(in srgb, var(--cifra-ink) 4%, transparent)" }}
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(value) => [formatAxisTick(Number(value), units), familyTitle]}
                    />
                    <Bar dataKey="value" name={familyTitle} maxBarSize={28} radius={CHART_CLEAN.barRadius}>
                      <LabelList dataKey="value" position="top" formatter={(value: unknown) => formatAxisTick(Number(value), units)} {...CHART_VALUE_LABEL} />
                      {family.points.map((point) => (
                        <Cell key={point.periodo} fill={point.value >= 0 ? CHART.clay : CHART.coral} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {insight ? <p className="mt-3 text-[13px] text-muted-foreground">{insight}</p> : null}
            </div>

            <aside className="min-w-0 lg:w-[35%]">
              <h3 className="font-sans text-base font-semibold text-foreground">{t("flujo.explanation")}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{family.descriptionKey ? t(family.descriptionKey) : family.description}</p>
              <dl className="mt-4 space-y-2">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <dt className="text-muted-foreground">
                    {t("flujo.currentPeriod", { period: family.points[family.points.length - 1]?.label ?? periodLabel(periodo) })}
                  </dt>
                  <dd className="financial-nums text-foreground">{formatAxisTick(family.actual, units)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <dt className="text-muted-foreground">{t("resultados.range")}</dt>
                  <dd className="financial-nums text-foreground">
                    {formatAxisTick(family.rango.min, units)} – {formatAxisTick(family.rango.max, units)}
                  </dd>
                </div>
                <DeltaRow label={t("flujo.vsPreviousMonth")} delta={family.vsMesAnterior} units={units} />
                <DeltaRow label={t("flujo.vsPreviousYear")} delta={family.vsMesAnioAnterior} units={units} />
              </dl>
              <p className="mt-4 text-[12px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{t("flujo.components")}</p>
              <ul className="mt-2 space-y-1.5">
                {family.componentes.map((item) => (
                  <li key={item.label} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-muted-foreground">{item.labelKey ? t(item.labelKey) : item.label}</span>
                    <span className="financial-nums text-foreground">{formatAxisTick(item.amount, units)}</span>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </>
      )}
    </ExpandableShell>
  );
}

export function FlujoActividadesView({
  periodo, units, rows,
}: { periodo: string; units: DisplayUnits; rows: FlujoMensual[] }) {
  const families = useMemo(() => buildFlujosPorActividad(rows, periodo), [rows, periodo]);

  return (
    <div className="space-y-4">
      {families.map((family) => (
        <ActividadCard key={family.key} family={family} periodo={periodo} units={units} />
      ))}
    </div>
  );
}
