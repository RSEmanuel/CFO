import * as XLSX from "xlsx";
import { AppError } from "@/auth/errors";
import type { IngestLimits } from "@/services/ingest/limits";
import type { Celda, DocumentoLeido, RangoCombinado, Seccion } from "@/services/ingest/types";

/**
 * Lector de Excel antiguo (.xls, formato binario 97-2003) con SheetJS. Entrega
 * el mismo `DocumentoLeido` que el lector de .xlsx y con la misma semántica:
 * las celdas de un rango combinado repiten el valor de la celda maestra, una
 * fórmula vale su resultado y un error de Excel (#N/A) queda vacío. Las fechas
 * solo son fecha cuando la celda tiene formato de fecha.
 */

function aCelda(celda: XLSX.CellObject | undefined): Celda {
  if (!celda) return null;
  switch (celda.t) {
    case "n":
      return typeof celda.v === "number" && Number.isFinite(celda.v) ? celda.v : null;
    case "s":
      return celda.v == null ? null : String(celda.v);
    case "d":
      return celda.v instanceof Date && !Number.isNaN(celda.v.getTime()) ? celda.v : null;
    case "b":
      return String(celda.v);
    default:
      // "e" (error de Excel) y "z" (vacía con formato).
      return null;
  }
}

function seccionDeHoja(nombre: string, hoja: XLSX.WorkSheet): Seccion {
  const ref = hoja["!ref"];
  if (!ref) return { nombre, filas: [] };
  const rango = XLSX.utils.decode_range(ref);
  // ExcelJS numera desde la fila 1 del archivo; SheetJS desde el inicio del rango usado.
  const filas: Celda[][] = Array.from({ length: rango.e.r + 1 }, () => []);
  for (let r = rango.s.r; r <= rango.e.r; r += 1) {
    const valores: Celda[] = [];
    for (let c = 0; c <= rango.e.c; c += 1) {
      valores.push(aCelda(hoja[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined));
    }
    filas[r] = valores;
  }

  const combinadas: RangoCombinado[] = [];
  for (const merge of hoja["!merges"] ?? []) {
    combinadas.push({ r1: merge.s.r + 1, c1: merge.s.c + 1, r2: merge.e.r + 1, c2: merge.e.c + 1 });
    const maestra = filas[merge.s.r]?.[merge.s.c] ?? null;
    for (let r = merge.s.r; r <= merge.e.r; r += 1) {
      for (let c = merge.s.c; c <= merge.e.c; c += 1) {
        const fila = filas[r];
        if (fila) fila[c] = maestra;
      }
    }
  }

  // Igual que ExcelJS: una fila termina en su última celda con valor, y las
  // filas vacías al final del rango no cuentan.
  for (const fila of filas) {
    while (fila.length > 0 && fila[fila.length - 1] === null) fila.pop();
  }
  while (filas.length > 0 && filas[filas.length - 1]!.length === 0) filas.pop();
  return { nombre, filas, ...(combinadas.length ? { combinadas } : {}) };
}

export async function leerXls(buffer: Buffer, filename: string, limits: IngestLimits): Promise<DocumentoLeido> {
  let libro: XLSX.WorkBook;
  try {
    libro = XLSX.read(buffer, { type: "buffer", cellDates: true, UTC: true });
  } catch (error) {
    const cifrado = /password|encrypt/i.test(error instanceof Error ? error.message : "");
    throw new AppError(
      "VALIDATION_ERROR",
      cifrado
        ? `${filename}: el archivo tiene contraseña. Quítasela en Excel y súbelo de nuevo.`
        : `${filename}: el archivo Excel está corrupto o no puede leerse.`,
      400,
    );
  }
  if (libro.SheetNames.length > limits.maxSheets) {
    throw new AppError("VALIDATION_ERROR", `${filename}: excede el máximo de hojas permitido.`, 413);
  }
  for (const nombre of libro.SheetNames) {
    const ref = libro.Sheets[nombre]?.["!ref"];
    if (!ref) continue;
    const rango = XLSX.utils.decode_range(ref);
    if (rango.e.r + 1 > limits.maxRows || rango.e.c + 1 > limits.maxColumns) {
      throw new AppError("VALIDATION_ERROR", `${filename}: excede los límites de filas o columnas.`, 413);
    }
  }
  return {
    formato: "xls",
    secciones: libro.SheetNames.map((nombre) => seccionDeHoja(nombre, libro.Sheets[nombre]!)),
    metadatos: {},
    avisos: [],
  };
}
