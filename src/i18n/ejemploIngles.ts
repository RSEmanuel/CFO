import type { Locale } from "@/i18n/config";

/**
 * Textos de la empresa de demostración («Distribuidora Ejemplo») en inglés.
 *
 * Sus cifras se guardan en español, igual que las de cualquier cliente. Con el
 * portal en inglés, la demostración se muestra completa en inglés: nombre de la
 * empresa, clientes, proveedores, conceptos de pólizas y movimientos.
 *
 * Solo reconoce los textos exactos que escribe `exampleCompanyGenerator` (y los
 * conceptos con folio de ejemplo «EJ-…»): un nombre o concepto de un cliente
 * real nunca coincide y se muestra como viene. El dato guardado no cambia.
 *
 * Si el generador agrega un texto nuevo, agrégalo aquí; `ejemploIngles.test.ts`
 * recorre todo lo que genera y falla si algo se queda en español.
 */

function clave(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("es-MX")
    .replace(/\s+/g, " ")
    .trim();
}

const EXACTOS: Record<string, string> = {
  // Empresa
  "distribuidora ejemplo (demostracion)": "Sample Distributor (demo)",
  // Clientes
  "cliente ejemplo norte": "Sample northern customer",
  "cliente ejemplo centro": "Sample central customer",
  "cliente ejemplo sur": "Sample southern customer",
  "cliente ejemplo bajio": "Sample western customer",
  "cliente ejemplo costa": "Sample coastal customer",
  // Proveedores
  "proveedor ejemplo acero": "Sample steel supplier",
  "proveedor ejemplo tornillos": "Sample screw supplier",
  "proveedor ejemplo pinturas": "Sample paint supplier",
  "proveedor ejemplo servicios": "Sample services supplier",
  "proveedor ejemplo montacargas": "Sample forklift supplier",
  // Líneas de negocio y centros de costos
  ferreteria: "Hardware",
  "construccion ligera": "Light construction",
  compras: "Purchasing",
  administracion: "Administration",
  operaciones: "Operations",
  // Conceptos de movimientos
  "publicidad y promocion": "Advertising and promotion",
  "fletes y combustible": "Freight and fuel",
  "honorarios contables": "Accounting fees",
  "sueldos de ventas": "Sales salaries",
  "sueldos de administracion": "Administrative salaries",
  "pago de iva del mes anterior": "Prior month VAT payment",
  "pago de isr del mes anterior": "Prior month income tax payment",
  "intereses del prestamo": "Loan interest",
  "pago de capital del prestamo": "Loan principal payment",
  "reparacion extraordinaria de bodega": "Extraordinary warehouse repair",
  "costo de ventas del mes": "Cost of sales for the month",
  "salida de mercancia vendida": "Merchandise sold out of inventory",
  "depreciacion del mes": "Depreciation for the month",
  "provision de isr": "Income tax provision",
  "compra de equipo": "Equipment purchases",
  // Conceptos de pólizas
  "ventas del mes (ejemplo)": "Sales for the month (sample)",
  "compras de mercancia y servicios (ejemplo)": "Merchandise and service purchases (sample)",
  "costo de ventas del mes (ejemplo)": "Cost of sales for the month (sample)",
  "depreciacion y provision de isr del mes (ejemplo)": "Depreciation and income tax provision for the month (sample)",
  "pagos a proveedores (ejemplo)": "Supplier payments (sample)",
  "nomina, honorarios y gastos pagados (ejemplo)": "Payroll, fees and expenses paid (sample)",
  "impuestos, intereses y prestamo (ejemplo)": "Taxes, interest and loan payments (sample)",
  "cobranza del mes (ejemplo)": "Collections for the month (sample)",
  "pago de equipo (ejemplo)": "Equipment payment (sample)",
};

/** Conceptos con folio de ejemplo («EJ-V-202610-01»); el folio se conserva tal cual. */
const CON_FOLIO: Array<[RegExp, string]> = [
  [/^factura (EJ-[\w-]+)$/i, "Invoice $1"],
  [/^pago (EJ-[\w-]+)$/i, "Payment $1"],
  [/^cobro (EJ-[\w-]+)$/i, "Collection $1"],
  [/^venta (EJ-[\w-]+)$/i, "Sale $1"],
  [/^iva (EJ-[\w-]+)$/i, "VAT $1"],
  [/^compra (EJ-[\w-]+)$/i, "Purchase $1"],
  [/^cobro de cliente, factura (EJ-[\w-]+)$/i, "Customer payment, invoice $1"],
  [/^pago factura (EJ-[\w-]+) a proveedor$/i, "Supplier payment, invoice $1"],
  [/^pago de renta de bodega (EJ-[\w-]+)$/i, "Warehouse rent payment $1"],
];

/** Inglés de un texto de la empresa de demostración, o null si no es uno de ellos. */
export function textoEjemploEnIngles(texto: string): string | null {
  if (!texto) return null;
  const exacto = EXACTOS[clave(texto)];
  if (exacto) return exacto;
  const limpio = texto.replace(/\s+/g, " ").trim();
  for (const [patron, ingles] of CON_FOLIO) {
    if (patron.test(limpio)) return limpio.replace(patron, ingles);
  }
  return null;
}

/**
 * Texto guardado (nombre de empresa, cliente, proveedor, concepto) listo para
 * pantalla en el idioma activo. Fuera de la demostración se devuelve igual.
 */
export function datoVisible(texto: string, locale: Locale): string {
  if (locale !== "en") return texto;
  return textoEjemploEnIngles(texto) ?? texto;
}
