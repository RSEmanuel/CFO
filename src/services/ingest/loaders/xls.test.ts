process.env.TZ = "UTC";

import assert from "node:assert/strict";
import test from "node:test";
import * as XLSX from "xlsx";
import { mapToMasterWorkbook } from "@/services/ingest/applyMapping";
import { BUILTIN_PROFILES } from "@/services/ingest/builtinProfiles";
import { detectDocument } from "@/services/ingest/detectDocument";
import { FIXTURES_SINTETICOS } from "@/services/ingest/fixtures/sinteticos";
import { getIngestLimits, validateIngestFile } from "@/services/ingest/limits";
import { formatoDeArchivo, leerDocumento } from "@/services/ingest/loaders";
import type { Celda } from "@/services/ingest/types";

/** El mismo libro guardado como Excel 97-2003. Las fechas conservan formato de
 * fecha, como en un .xls exportado de CONTPAQi. */
async function comoXls(xlsx: Buffer): Promise<Buffer> {
  const libro = XLSX.read(xlsx, { type: "buffer", cellDates: true, UTC: true });
  for (const nombre of libro.SheetNames) {
    const hoja = libro.Sheets[nombre]!;
    for (const clave of Object.keys(hoja)) {
      const celda = hoja[clave] as XLSX.CellObject;
      if (!clave.startsWith("!") && celda.t === "d") celda.z = "dd/mm/yyyy";
    }
  }
  return XLSX.write(libro, { type: "buffer", bookType: "biff8", cellDates: true }) as Buffer;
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
      sheetName: detect.sheetName,
      headers: detect.headers,
      headerRow: detect.headerRow,
      notes: detect.notes,
    },
    mapeo: mapeo ? JSON.parse(JSON.stringify(mapeo).split(filename).join("<archivo>")) : null,
  };
}

/** Celdas con valor de cada hoja: lo que un parser puede leer. */
function celdasConValor(filas: Celda[][]): Array<[number, number, string]> {
  const salida: Array<[number, number, string]> = [];
  filas.forEach((fila, r) =>
    fila.forEach((valor, c) => {
      if (valor === null) return;
      const texto = valor instanceof Date ? `fecha:${valor.toISOString()}` : `${typeof valor}:${valor}`;
      salida.push([r + 1, c + 1, texto]);
    }),
  );
  return salida;
}

const NO_PLANTILLA = FIXTURES_SINTETICOS.filter((fixture) => fixture.nombre !== "plantilla-master");

test("xls: cada hoja trae las mismas celdas con valor que su .xlsx", async () => {
  for (const fixture of FIXTURES_SINTETICOS) {
    const xlsx = await fixture.build();
    const esperado = await leerDocumento(xlsx, fixture.filename);
    const actual = await leerDocumento(await comoXls(xlsx), fixture.filename.replace(/\.xlsx$/, ".xls"));
    assert.equal(actual.formato, "xls");
    assert.deepEqual(
      actual.secciones.map((seccion) => seccion.nombre),
      esperado.secciones.map((seccion) => seccion.nombre),
    );
    actual.secciones.forEach((seccion, i) => {
      const otra = esperado.secciones[i]!;
      assert.deepEqual(celdasConValor(seccion.filas), celdasConValor(otra.filas), `"${fixture.nombre}" hoja ${seccion.nombre}`);
      assert.deepEqual(seccion.combinadas ?? [], otra.combinadas ?? [], `"${fixture.nombre}" combinadas`);
    });
  }
});

test("equivalencia: cada reporte de CONTPAQi en .xls da lo mismo que en .xlsx", async () => {
  for (const fixture of NO_PLANTILLA) {
    const xlsx = await fixture.build();
    const esperado = await resultado(xlsx, fixture.filename);
    const actual = await resultado(await comoXls(xlsx), fixture.filename.replace(/\.xlsx$/, ".xls"));
    assert.deepEqual(actual, esperado, `"${fixture.nombre}" se leyó distinto como .xls`);
  }
});

test("pólizas en .xls: se guardan igual que en .xlsx", async () => {
  const fixture = FIXTURES_SINTETICOS.find((item) => item.nombre === "compac-polizas")!;
  const actual = await resultado(await comoXls(await fixture.build()), "polizas_demo.xls");
  assert.equal(actual.clasificacion.documentType, "diarios_polizas");
  assert.equal(actual.clasificacion.persistable, true);
  assert.ok((actual.mapeo?.workbook.polizas.length ?? 0) > 0, "debe traer pólizas");
});

test("plantilla de Cifra en .xls: se reconoce, no se guarda y Cifra dice qué hacer", async () => {
  const fixture = FIXTURES_SINTETICOS.find((item) => item.nombre === "plantilla-master")!;
  const buffer = await comoXls(await fixture.build());
  const detect = await detectDocument(buffer, "plantilla_demo.xls", BUILTIN_PROFILES);
  assert.equal(detect.documentType, "master_workbook");
  assert.equal(detect.persistable, false);
  assert.equal(
    detect.notes[0],
    "La plantilla de Cifra se sube en .xlsx. Ábrela en Excel, guárdala como .xlsx y súbela de nuevo.",
  );
  const mapeo = await mapToMasterWorkbook({
    buffer,
    filename: "plantilla_demo.xls",
    documentType: "master_workbook",
    sourceSystem: "master_template",
    sheetName: null,
    profile: null,
    periodo: 7,
    anio: 2026,
  });
  assert.equal(mapeo.workbook.balanza.length, 0);
  assert.match(mapeo.warnings[0]?.message ?? "", /se sube en \.xlsx/);
});

test("un .xlsx renombrado a .xls se lee como .xlsx", async () => {
  const fixture = FIXTURES_SINTETICOS.find((item) => item.nombre === "compac-balanza")!;
  const xlsx = await fixture.build();
  assert.equal(formatoDeArchivo(xlsx, "balanza.xls"), "xlsx");
  assert.doesNotThrow(() => validateIngestFile(xlsx, "balanza.xls"));
  assert.deepEqual(await resultado(xlsx, "balanza.xls"), await resultado(xlsx, "balanza.xlsx"));
});

test("validación de .xls: Excel antiguo sí, texto o archivo dañado no", async () => {
  const xls = await comoXls(await FIXTURES_SINTETICOS[1]!.build());
  assert.equal(formatoDeArchivo(xls, "demo.xls"), "xls");
  assert.doesNotThrow(() => validateIngestFile(xls, "demo.xls"));
  assert.throws(() => validateIngestFile(Buffer.from("<html>tabla</html>"), "demo.xls"), /no es un Excel válido/);
  assert.throws(() => validateIngestFile(Buffer.alloc(0), "demo.xls"), /vacío/);
  assert.throws(() => validateIngestFile(xls, "demo.csv"), /\(\.xlsx o \.xls\)/);
  const limites = { ...getIngestLimits(), maxFileBytes: 10 };
  assert.throws(() => validateIngestFile(xls, "demo.xls", limites), /excede el límite/);
  // Firma de Excel antiguo con contenido roto.
  const roto = Buffer.concat([xls.subarray(0, 8), Buffer.alloc(600, 7)]);
  await assert.rejects(leerDocumento(roto, "roto.xls"), /corrupto o no puede leerse/);
});

test("xls: límites de hojas, filas y columnas", async () => {
  const xls = await comoXls(await FIXTURES_SINTETICOS[1]!.build());
  await assert.rejects(leerDocumento(xls, "demo.xls", { ...getIngestLimits(), maxRows: 3 }), /límites/);
  await assert.rejects(leerDocumento(xls, "demo.xls", { ...getIngestLimits(), maxColumns: 2 }), /límites/);
  await assert.rejects(leerDocumento(xls, "demo.xls", { ...getIngestLimits(), maxSheets: 0 }), /hojas/);
});
