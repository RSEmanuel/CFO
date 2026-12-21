/** Escala y margen de la gráfica «Ingresos vs costos». Sin React: se prueba aparte. */

type Punto = { ingreso: number | null; costo: number | null };

function finite(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** Margen sobre ventas en %, o null si no hay ventas. */
export function brechaPct(ingreso: number | null, costo: number | null): number | null {
  if (!finite(ingreso) || !finite(costo) || ingreso <= 0) {
    return null;
  }
  return ((ingreso - costo) / ingreso) * 100;
}

function niceStep(raw: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  return factor * magnitude;
}

/**
 * Eje Y ajustado al rango de los datos (no desde $0) para que la tendencia se vea,
 * con marcas redondas: devuelve el dominio y las marcas.
 */
export function trendScale(data: Punto[]): { domain: [number, number]; ticks: number[] } {
  const values = data.flatMap((d) => [d.ingreso, d.costo]).filter(finite);
  if (values.length === 0) {
    return { domain: [0, 1], ticks: [0, 1] };
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, Math.abs(max) * 0.1, 1);
  const step = niceStep(span / 4);
  let low = Math.floor((min - span * 0.08) / step) * step;
  if (min >= 0) {
    low = Math.max(0, low);
  }
  const high = Math.ceil((max + span * 0.08) / step) * step;
  const ticks: number[] = [];
  for (let tick = low; tick <= high + step / 2; tick += step) {
    ticks.push(Math.round(tick));
  }
  return { domain: [low, high], ticks };
}

