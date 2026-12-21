import { trailingMonthlyRows, TREND_WINDOW_MONTHS, type MonthlyFinancials } from "@/services/financialDataTransformer";

export type IngresoComparado = {
  /** AAAA-MM del mes de este año. */
  periodo: string;
  actual: number | null;
  /** Mismo mes del año anterior; null si ese mes no está cargado. */
  anterior: number | null;
  /** Variación en % contra el año anterior; null sin base comparable. */
  variacionPct: number | null;
};

function mismoMesAnioAnterior(periodo: string): string {
  const [anio, mes] = periodo.split("-");
  return `${Number(anio) - 1}-${mes}`;
}

function cifra(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Ingreso de los últimos 12 meses hasta `endPeriod`, cada uno con su mismo mes del año
 * anterior. Usa `ingreso_total` de las filas mensuales, la misma cifra de la serie de Ingreso.
 */
export function ingresoContraAnioAnterior(
  rows: MonthlyFinancials[],
  endPeriod: string | undefined,
  count = TREND_WINDOW_MONTHS,
): IngresoComparado[] {
  const porPeriodo = new Map(rows.map((row) => [row.periodo, row]));
  return trailingMonthlyRows(rows, endPeriod, count).map((row) => {
    const actual = cifra(row.ingreso_total);
    const anterior = cifra(porPeriodo.get(mismoMesAnioAnterior(row.periodo))?.ingreso_total);
    const variacionPct =
      actual != null && anterior != null && anterior > 0 ? ((actual - anterior) / anterior) * 100 : null;
    return { periodo: row.periodo, actual, anterior, variacionPct };
  });
}
