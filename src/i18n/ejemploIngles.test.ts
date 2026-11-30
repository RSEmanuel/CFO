import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { datoVisible, textoEjemploEnIngles } from "./ejemploIngles";
import { etiquetaFlujoCategoria } from "./flujoCategoria";
import { nombreCuentaVisible } from "./nombreVisible";
import { createT } from "./translate";
import { EXAMPLE_TENANT } from "@/services/tenants/constants";
import { generateExampleCompany } from "@/services/exampleCompanyGenerator";

/** Palabras que delatan un texto que se quedó en español. */
const ESPANOL =
  /(?:^|[^\p{L}])(de|del|la|las|el|los|y|por|para|con|ejemplo|demostracion|cliente|proveedor|factura|pago|cobro|venta|ventas|compra|compras|mes|sueldos|bodega|renta|prestamo|mercancia|depreciacion|nomina|impuestos|intereses|equipo|cobranza|honorarios|fletes|publicidad|reparacion|salida|anterior|egr|ingr)(?=$|[^\p{L}])|[áéíóúñ]/iu;

function sinAcentos(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}/gu, "");
}

function enIngles(texto: string): boolean {
  return !ESPANOL.test(texto) && !ESPANOL.test(sinAcentos(texto));
}

describe("empresa de demostración en inglés", () => {
  const company = generateExampleCompany({ anio: 2026, periodo: 10 });
  const t = createT("en");

  it("traduce el nombre de la empresa", () => {
    assert.equal(datoVisible(EXAMPLE_TENANT.name, "en"), "Sample Distributor (demo)");
    assert.equal(datoVisible(EXAMPLE_TENANT.name, "es"), EXAMPLE_TENANT.name);
  });

  it("todas las cuentas, clientes y proveedores se ven en inglés", () => {
    for (const cuenta of [...company.cuentas, ...company.catalogo]) {
      const visible = nombreCuentaVisible(cuenta.nombreCuenta, cuenta.idCuenta, "en", t);
      assert.ok(enIngles(visible), `${cuenta.nombreCuenta} → ${visible}`);
    }
    for (const venta of company.ventas) {
      const visible = datoVisible(venta.nombreCliente, "en");
      assert.ok(enIngles(visible), `${venta.nombreCliente} → ${visible}`);
      assert.ok(enIngles(datoVisible(venta.lineaNegocio, "en")), venta.lineaNegocio);
    }
    for (const egreso of company.egresos) {
      assert.ok(enIngles(datoVisible(egreso.nombreProveedor, "en")), egreso.nombreProveedor);
      assert.ok(enIngles(datoVisible(egreso.centroDeCostos, "en")), egreso.centroDeCostos);
    }
  });

  it("todos los conceptos de pólizas y auxiliares se ven en inglés", () => {
    const conceptos = new Set([
      ...company.auxMovimientos.map((mov) => mov.concepto),
      ...company.polizas.map((poliza) => poliza.concepto),
      ...company.polizaMovimientos.map((mov) => mov.concepto),
    ]);
    for (const concepto of conceptos) {
      const visible = datoVisible(concepto, "en");
      assert.ok(enIngles(visible), `${concepto} → ${visible}`);
    }
  });

  it("las categorías del flujo se ven en inglés", () => {
    for (const linea of company.flujoDetalle) {
      const visible = etiquetaFlujoCategoria(linea.categoriaKey, linea.labelOrigen, t, "en");
      assert.ok(enIngles(visible), `${linea.labelOrigen} → ${visible}`);
    }
  });

  it("conserva el folio y no toca textos de clientes reales", () => {
    assert.equal(datoVisible("Cobro de cliente, factura EJ-V-202610-03", "en"), "Customer payment, invoice EJ-V-202610-03");
    assert.equal(datoVisible("Factura EJ-E-202610-P004R", "en"), "Invoice EJ-E-202610-P004R");
    assert.equal(textoEjemploEnIngles("Factura A-1234"), null);
    assert.equal(textoEjemploEnIngles("Cliente Norte SA de CV"), null);
    assert.equal(datoVisible("Comercializadora del Golfo", "en"), "Comercializadora del Golfo");
  });
});
