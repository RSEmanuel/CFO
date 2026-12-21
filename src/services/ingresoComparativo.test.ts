import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { MonthlyFinancials } from "@/services/financialDataTransformer";
import { ingresoContraAnioAnterior } from "@/services/ingresoComparativo";

function fila(periodo: string, ingreso: number): MonthlyFinancials {
  return { periodo, ingreso_total: ingreso, costo_total: 0 } as unknown as MonthlyFinancials;
}

describe("ingresoContraAnioAnterior", () => {
  it("empareja cada mes con el mismo mes del año anterior", () => {
    const rows = [fila("2025-03", 100), fila("2025-04", 200), fila("2026-03", 150), fila("2026-04", 180)];
    const result = ingresoContraAnioAnterior(rows, "2026-04", 2);
    assert.deepEqual(
      result.map((r) => [r.periodo, r.actual, r.anterior]),
      [
        ["2026-03", 150, 100],
        ["2026-04", 180, 200],
      ],
    );
    assert.equal(result[0].variacionPct, 50);
    assert.equal(result[1].variacionPct, -10);
  });

  it("sin el mes del año anterior no inventa comparación", () => {
    const result = ingresoContraAnioAnterior([fila("2026-01", 90)], "2026-01");
    assert.equal(result[0].anterior, null);
    assert.equal(result[0].variacionPct, null);
  });

  it("una base en cero no da porcentaje", () => {
    const result = ingresoContraAnioAnterior([fila("2025-05", 0), fila("2026-05", 40)], "2026-05", 1);
    assert.equal(result[0].anterior, 0);
    assert.equal(result[0].variacionPct, null);
  });
});
