process.env.TZ = "UTC";

import assert from "node:assert/strict";
import test from "node:test";
import { mapToMasterWorkbook } from "@/services/ingest/applyMapping";
import { BUILTIN_PROFILES } from "@/services/ingest/builtinProfiles";
import { detectDocument } from "@/services/ingest/detectDocument";
import { FIXTURES_SINTETICOS } from "@/services/ingest/fixtures/sinteticos";
import { getIngestLimits, validateIngestFile } from "@/services/ingest/limits";
import { leerDocumento } from "@/services/ingest/loaders";
import {
  aCifra,
  decodificar,
  detectarDelimitador,
  detectarSeparadorDecimal,
  partirFilas,
} from "@/services/ingest/loaders/texto";
import type { Celda } from "@/services/ingest/types";

/* ---------- Piezas del lector ---------- */

test("texto: cifras con signo, $, miles, paréntesis y signo al final", () => {
  assert.equal(aCifra("1234", "."), 1234);
  assert.equal(aCifra("1,234.56", "."), 1234.56);
  assert.equal(aCifra("$1,234.56", "."), 1234.56);
  assert.equal(aCifra("$ 1,234.56", "."), 1234.56);
  assert.equal(aCifra("-1,234.56", "."), -1234.56);
  assert.equal(aCifra("-$1,234.56", "."), -1234.56);
  assert.equal(aCifra("(1,234.56)", "."), -1234.56);
  assert.equal(aCifra("($500)", "."), -500);
  assert.equal(aCifra("1,234.56-", "."), -1234.56);
  assert.equal(aCifra("0", "."), 0);
  assert.equal(aCifra("0.50", "."), 0.5);
  assert.equal(aCifra("1.234,56", ","), 1234.56);
  assert.equal(aCifra("(1.234,56)", ","), -1234.56);
});

test("texto: códigos, folios y fechas se quedan como texto", () => {
  assert.equal(aCifra("1105-0001-0001-0000", "."), null);
  assert.equal(aCifra("000123", "."), null);
  assert.equal(aCifra("02/Jul/2026", "."), null);
  assert.equal(aCifra("2026-07-15", "."), null);
  assert.equal(aCifra("F-1", "."), null);
  assert.equal(aCifra("12,34", "."), null, "miles mal agrupados no es cifra");
  assert.equal(aCifra("", "."), null);
});

test("texto: separador decimal por mayoría de cifras", () => {
  assert.equal(detectarSeparadorDecimal(["1,234.56", "10.00", "Ventas"]), ".");
  assert.equal(detectarSeparadorDecimal(["1.234,56", "10,00", "Ventas"]), ",");
  assert.equal(detectarSeparadorDecimal(["100", "Ventas"]), ".");
});

test("texto: delimitador coma, punto y coma, tabulador y barra", () => {
  assert.equal(detectarDelimitador("a,b,c\n1,2,3\n"), ",");
  assert.equal(detectarDelimitador("a;b;c\n1;2;3\n"), ";");
  assert.equal(detectarDelimitador("a\tb\tc\n1\t2\t3\n"), "\t");
  assert.equal(detectarDelimitador("a|b|c\n1|2|3\n"), "|");
  // Las comas dentro de comillas no cuentan: el separador es punto y coma.
  assert.equal(detectarDelimitador('"Ventas, netas";"1,234.56"\n"Costo, total";"500.00"\n'), ";");
  assert.equal(detectarDelimitador("solo una columna\notra línea\n"), null);
});

test("texto: comillas con separador, salto de línea y comillas escapadas", () => {
  const filas = partirFilas('a,"b,c","d ""e""",f\r\n"línea\nsegunda",2\n', ",");
  assert.deepEqual(filas, [
    ["a", "b,c", 'd "e"', "f"],
    ["línea\nsegunda", "2"],
  ]);
});

test("texto: UTF-8 con BOM, UTF-16 y Windows-1252", () => {
  assert.deepEqual(decodificar(Buffer.from("\ufeffCompañía", "utf8")), { texto: "Compañía", codificacion: "utf-8" });
  assert.deepEqual(decodificar(Buffer.from("Compañía", "utf8")), { texto: "Compañía", codificacion: "utf-8" });
  assert.deepEqual(decodificar(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("Pólizas", "utf16le")])), {
    texto: "Pólizas",
    codificacion: "utf-16",
  });
  assert.deepEqual(decodificar(Buffer.from("Compañía", "latin1")), { texto: "Compañía", codificacion: "windows-1252" });
});

test("texto: documento con una sección nombrada como el archivo y filas reales", async () => {
  const csv = "Cuenta,Nombre,Saldo\n\n1101,Bancos Demo,\"$1,000.00\"\n2101,Proveedores Demo,(500)\n,,\n";
  const doc = await leerDocumento(Buffer.from(csv), "reportes/Balanza demo.csv");
  assert.equal(doc.formato, "csv");
  assert.equal(doc.secciones.length, 1);
  assert.equal(doc.secciones[0]!.nombre, "Balanza demo");
  assert.deepEqual(doc.secciones[0]!.filas, [
    ["Cuenta", "Nombre", "Saldo"],
    [],
    [1101, "Bancos Demo", 1000],
    [2101, "Proveedores Demo", -500],
  ]);
  assert.equal(doc.metadatos.delimitador, "coma");
  const txt = await leerDocumento(Buffer.from("a\tb\n1\t2\n"), "demo.TXT");
  assert.equal(txt.formato, "txt");
});

test("texto: avisos de codificación de Windows y de coma decimal", async () => {
  const doc = await leerDocumento(Buffer.from("Compañía;Saldo\nDemo;1.234,56\n", "latin1"), "demo.csv");
  assert.deepEqual(doc.secciones[0]!.filas, [["Compañía", "Saldo"], ["Demo", 1234.56]]);
  assert.equal(doc.avisos.length, 2);
});

test("texto: límites de filas y columnas, y archivos que no son texto", async () => {
  const limites = { ...getIngestLimits(), maxRows: 2, maxColumns: 3 };
  await assert.rejects(leerDocumento(Buffer.from("1\n2\n3\n"), "demo.csv", limites), /límites/);
  await assert.rejects(leerDocumento(Buffer.from("1,2,3,4\n"), "demo.csv", limites), /límites/);
  await assert.rejects(leerDocumento(Buffer.from([0x61, 0x00, 0x62, 0x00, 0x00, 0x00]), "demo.csv"), /no parece un archivo de texto/);
});

test("validación: extensiones, archivo vacío y Excel disfrazado de CSV", async () => {
  assert.doesNotThrow(() => validateIngestFile(Buffer.from("a,b\n"), "demo.csv"));
  assert.doesNotThrow(() => validateIngestFile(Buffer.from("a\tb\n"), "demo.txt"));
  assert.throws(() => validateIngestFile(Buffer.from("a,b\n"), "demo.pdf"), /\.xlsx, \.xls, \.csv o \.txt/);
  assert.throws(() => validateIngestFile(Buffer.alloc(0), "demo.csv"), /vacío/);
  const excel = await FIXTURES_SINTETICOS[1]!.build();
  assert.throws(() => validateIngestFile(excel, "demo.csv"), /extensión de texto/);
  assert.doesNotThrow(() => validateIngestFile(excel, "demo.xlsx"));
  const limites = { ...getIngestLimits(), maxFileBytes: 3 };
  assert.throws(() => validateIngestFile(Buffer.from("a,b,c\n"), "demo.csv", limites), /excede el límite/);
});

/* ---------- Equivalencia contra Excel ---------- */

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

type Estilo = {
  delimitador: string;
  /** Cómo se escribe una cifra en el texto. */
  cifra: (n: number) => string;
};

const COMA_SIMPLE: Estilo = { delimitador: ",", cifra: (n) => String(n) };
const PUNTO_Y_COMA_CON_FORMATO: Estilo = {
  delimitador: ";",
  cifra: (n) => {
    const texto = `$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    return n < 0 ? `(${texto})` : texto;
  },
};
const TABULADOR: Estilo = { delimitador: "\t", cifra: (n) => n.toFixed(2) };

function celdaComoTexto(valor: Celda, estilo: Estilo): string {
  if (valor === null) return "";
  if (typeof valor === "number") return estilo.cifra(valor);
  if (valor instanceof Date) {
    // Así exporta CONTPAQi las fechas en texto: 15/Jul/2026.
    const dia = String(valor.getUTCDate()).padStart(2, "0");
    return `${dia}/${MESES[valor.getUTCMonth()]}/${valor.getUTCFullYear()}`;
  }
  const necesitaComillas = valor.includes(estilo.delimitador) || /["\r\n]/.test(valor) || /^\s|\s$/.test(valor);
  return necesitaComillas ? `"${valor.replace(/"/g, '""')}"` : valor;
}

async function excelComoTexto(buffer: Buffer, filename: string, estilo: Estilo): Promise<string> {
  const doc = await leerDocumento(buffer, filename);
  const filas = doc.secciones[0]!.filas;
  return filas.map((fila) => fila.map((valor) => celdaComoTexto(valor, estilo)).join(estilo.delimitador)).join("\r\n");
}

/** Lo que importa del resultado: tipo, perfil, periodo y lo que se guardaría. */
async function resultado(buffer: Buffer, filename: string) {
  const detect = await detectDocument(buffer, filename, BUILTIN_PROFILES);
  const profile = detect.selectedProfileId
    ? BUILTIN_PROFILES.find((candidate) => candidate.id === detect.selectedProfileId) ?? null
    : null;
  const mapeo = detect.persistable
    ? await mapToMasterWorkbook({
        buffer,
        filename,
        documentType: detect.documentType,
        sourceSystem: detect.sourceSystem,
        sheetName: detect.sheetName,
        profile,
        periodo: detect.inferredPeriodo ?? 0,
        anio: detect.inferredAnio ?? 0,
      })
    : null;
  return {
    clasificacion: {
      sourceSystem: detect.sourceSystem,
      documentType: detect.documentType,
      persistable: detect.persistable,
      selectedProfileId: detect.selectedProfileId,
      inferredPeriodo: detect.inferredPeriodo,
      inferredAnio: detect.inferredAnio,
      headers: detect.headers,
      headerRow: detect.headerRow,
    },
    // El nombre del archivo y el de la hoja (en CSV es el del archivo) aparecen
    // en algunos avisos; se comparan sin ellos.
    mapeo: mapeo
      ? JSON.parse(
          JSON.stringify(mapeo, (key, value) => (key === "sheet" ? "<hoja>" : value))
            .split(filename)
            .join("<archivo>"),
        )
      : null,
  };
}

/** Nombre del CSV tal como lo guardaría un usuario al exportar el reporte. */
const NOMBRE_EXPORTADO: Record<string, string> = {
  "compac-balanza": "Balanza de Comprobación jul 2026",
  "compac-flujo": "Flujo de Efectivo jul 2026",
  "compac-auxiliar": "Reporte de COMPAC auxiliares jul 2026",
  desconocido: "notas",
};

const EQUIVALENTES = FIXTURES_SINTETICOS.filter((fixture) => fixture.nombre in NOMBRE_EXPORTADO);

for (const [etiqueta, estilo, extension] of [
  ["coma", COMA_SIMPLE, "csv"],
  ["punto y coma con $ y paréntesis", PUNTO_Y_COMA_CON_FORMATO, "csv"],
  ["tabulador en .txt", TABULADOR, "txt"],
] as const) {
  test(`equivalencia (${etiqueta}): el CSV da lo mismo que el Excel`, async () => {
    for (const fixture of EQUIVALENTES) {
      const nombre = NOMBRE_EXPORTADO[fixture.nombre]!;
      const excel = await fixture.build();
      const esperado = await resultado(excel, `${nombre}.xlsx`);
      const texto = await excelComoTexto(excel, fixture.filename, estilo);
      const actual = await resultado(Buffer.from(texto, "utf8"), `${nombre}.${extension}`);
      assert.deepEqual(actual, esperado, `"${fixture.nombre}" se leyó distinto como ${etiqueta}`);
    }
  });
}

test("equivalencia: un CSV en codificación de Windows conserva los acentos", async () => {
  const fixture = FIXTURES_SINTETICOS.find((item) => item.nombre === "compac-auxiliar")!;
  const nombre = NOMBRE_EXPORTADO[fixture.nombre]!;
  const excel = await fixture.build();
  const esperado = await resultado(excel, `${nombre}.xlsx`);
  const texto = await excelComoTexto(excel, fixture.filename, COMA_SIMPLE);
  const actual = await resultado(Buffer.from(texto, "latin1"), `${nombre}.csv`);
  assert.deepEqual(actual, esperado);
});

test("pólizas en CSV: se reconocen, no se guardan y Cifra dice qué hacer", async () => {
  const fixture = FIXTURES_SINTETICOS.find((item) => item.nombre === "compac-polizas")!;
  const texto = await excelComoTexto(await fixture.build(), fixture.filename, COMA_SIMPLE);
  const buffer = Buffer.from(texto, "utf8");
  const detect = await detectDocument(buffer, "Diarios y Pólizas jul 2026.csv", BUILTIN_PROFILES);
  assert.equal(detect.documentType, "diarios_polizas");
  assert.equal(detect.persistable, false);
  assert.equal(
    detect.notes[0],
    "Por ahora Cifra lee pólizas solo desde Excel. Exporta el impreso de pólizas a Excel y súbelo de nuevo.",
  );
  // Aunque alguien fuerce el perfil al confirmar, el mapeo no lee pólizas de texto.
  const mapeo = await mapToMasterWorkbook({
    buffer,
    filename: "polizas.csv",
    documentType: "diarios_polizas",
    sourceSystem: "compac",
    sheetName: null,
    profile: null,
    periodo: 7,
    anio: 2026,
  });
  assert.equal(mapeo.workbook.polizas.length, 0);
  assert.match(mapeo.warnings[0]?.message ?? "", /solo desde Excel/);
});

test("equivalencia: un CSV con nombre genérico se reconoce igual que el Excel", async () => {
  for (const fixture of EQUIVALENTES.filter((item) => item.nombre !== "desconocido")) {
    const excel = await fixture.build();
    const esperado = await resultado(excel, fixture.filename);
    const texto = await excelComoTexto(excel, fixture.filename, COMA_SIMPLE);
    const actual = await resultado(Buffer.from(texto, "utf8"), "export.csv");
    assert.deepEqual(actual.clasificacion, esperado.clasificacion, `"${fixture.nombre}" sin pista en el nombre`);
    assert.deepEqual(actual.mapeo, esperado.mapeo, `"${fixture.nombre}" sin pista en el nombre`);
  }
});
