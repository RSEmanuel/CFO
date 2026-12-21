import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { brechaPct, trendScale } from "@/lib/tendenciaEscala";

describe("trendScale", () => {
  it("recorta el eje al rango de los datos con marcas redondas", () => {
    const { domain, ticks } = trendScale([
      { ingreso: 822_000, costo: 543_000 },
      { ingreso: 619_000, costo: 409_000 },
    ]);
    assert.ok(domain[0] > 0 && domain[0] <= 409_000);
    assert.ok(domain[1] >= 822_000);
    const step = ticks[1] - ticks[0];
    assert.ok(ticks.every((tick, i) => i === 0 || tick - ticks[i - 1] === step));
    assert.equal(ticks[0], domain[0]);
  });

  it("sin datos no truena", () => {
    assert.deepEqual(trendScale([{ ingreso: null, costo: null }]).domain, [0, 1]);
  });
});

describe("brechaPct", () => {
  it("es lo que queda de cada venta después del costo", () => {
    assert.equal(Math.round(brechaPct(822, 543)!), 34);
  });
  it("sin ventas no hay porcentaje", () => {
    assert.equal(brechaPct(0, 10), null);
    assert.equal(brechaPct(null, 10), null);
  });
});
