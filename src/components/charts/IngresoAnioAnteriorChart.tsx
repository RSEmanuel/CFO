"use client";

import { useLocale } from "@/context/LocaleContext";
import { useEtiquetaPeriodo } from "@/hooks/use-etiqueta-periodo";
import { CHART_AXIS, CHART_CLEAN, CHART_FONT, CHART_TOOLTIP } from "@/lib/chart-theme";
import { periodLabel, type MonthlyFinancials } from "@/services/financialDataTransformer";
import { ingresoContraAnioAnterior } from "@/services/ingresoComparativo";
import { formatAxisTick, formatMxn, type DisplayUnits } from "@/services/money";
import { useMemo } from "react";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/** Este año en cobalto (el mes elegido pleno), el año pasado en cobalto claro. */
const ACTUAL = CHART_CLEAN.thisYear;
const ACTUAL_SELECCIONADO = CHART_CLEAN.selected;
const ANTERIOR = CHART_CLEAN.lastYear;

type Dato = {
  periodo: string;
  label: string;
  actual: number | null;
  anterior: number | null;
  variacionPct: number | null;
};

function ComparadoTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload?: Dato }> }) {
  const { t } = useLocale();
  const dato = payload?.[0]?.payload;
  if (!active || !dato) {
    return null;
  }
  const filas: Array<[string, string, string]> = [
    [t("resultados.thisYear"), dato.actual == null ? t("common.na") : formatMxn(dato.actual), ACTUAL_SELECCIONADO],
    [t("resultados.lastYear"), dato.anterior == null ? t("common.na") : formatMxn(dato.anterior), ANTERIOR],
  ];
  return (
    <div style={CHART_TOOLTIP}>
      <p className="mb-1 text-[13px] font-medium text-muted-foreground">{dato.label}</p>
      {filas.map(([nombre, valor, color]) => (
        <p key={nombre} className="flex items-center justify-between gap-6 text-sm">
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} aria-hidden />
            {nombre}
          </span>
          <span className="cifra-num">{valor}</span>
        </p>
      ))}
      {dato.variacionPct == null ? null : (
        <p className="mt-1 flex justify-between gap-6 border-t border-border pt-1 text-sm">
          <span>{t("resultados.vsLastYear")}</span>
          <span className="cifra-num">
            {dato.variacionPct > 0 ? "+" : ""}
            {dato.variacionPct.toFixed(1)}%
          </span>
        </p>
      )}
    </div>
  );
}

export function IngresoAnioAnteriorChart({
  rows,
  periodo,
  units,
}: {
  rows: MonthlyFinancials[];
  periodo: string;
  units: DisplayUnits;
}) {
  const { t } = useLocale();
  const etiquetaPeriodo = useEtiquetaPeriodo();
  const data = useMemo<Dato[]>(
    () =>
      ingresoContraAnioAnterior(rows, periodo).map((fila) => ({
        ...fila,
        label: etiquetaPeriodo(periodLabel(fila.periodo)),
      })),
    [rows, periodo, etiquetaPeriodo],
  );
  const hayAnterior = data.some((dato) => dato.anterior != null);

  return (
    <div className="flex h-full w-full min-w-0 flex-col">
      <ul className="mb-2 flex flex-wrap items-center gap-5 text-[13px] text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-sm" style={{ backgroundColor: ACTUAL_SELECCIONADO }} aria-hidden />
          {t("resultados.thisYear")}
        </li>
        {hayAnterior ? (
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm" style={{ backgroundColor: ANTERIOR }} aria-hidden />
            {t("resultados.lastYear")}
          </li>
        ) : null}
      </ul>
      <div className="min-h-0 w-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          {/* Sin eje Y ni cuadrícula: el valor va sobre cada barra de este año. */}
          <BarChart data={data} margin={{ top: 28, right: 8, left: 8, bottom: 4 }} barGap={4} barCategoryGap="18%">
            <XAxis
              dataKey="label"
              tick={{ fill: CHART_AXIS.tick, fontSize: CHART_FONT }}
              axisLine={{ stroke: CHART_CLEAN.baseline, strokeWidth: 1.2 }}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={6}
            />
            <YAxis hide />
            <Tooltip cursor={{ fill: "color-mix(in srgb, var(--cifra-ink) 4%, transparent)" }} content={<ComparadoTooltip />} />
            {hayAnterior ? (
              <Bar dataKey="anterior" fill={ANTERIOR} radius={CHART_CLEAN.barRadius} isAnimationActive={false} />
            ) : null}
            <Bar dataKey="actual" radius={CHART_CLEAN.barRadius} isAnimationActive={false}>
              {data.map((dato) => (
                <Cell key={dato.periodo} fill={dato.periodo === periodo ? ACTUAL_SELECCIONADO : ACTUAL} />
              ))}
              <LabelList
                dataKey="actual"
                content={({ x, y, width, value, index }) => {
                  const dato = index == null ? undefined : data[index];
                  const numero = typeof value === "number" ? value : Number(value);
                  if (!dato || x == null || y == null || !Number.isFinite(numero)) {
                    return null;
                  }
                  const elegido = dato.periodo === periodo;
                  return (
                    <text
                      x={Number(x) + Number(width ?? 0) / 2}
                      y={Number(y) - 7}
                      textAnchor="middle"
                      fill={elegido ? "var(--cifra-ink)" : CHART_CLEAN.label}
                      fontSize={elegido ? 13 : CHART_CLEAN.labelSize}
                      fontWeight={elegido ? 700 : 400}
                      fontFamily="var(--cifra-font-mono)"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {formatAxisTick(numero, units)}
                    </text>
                  );
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
