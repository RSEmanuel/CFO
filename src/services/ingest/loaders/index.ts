import { getIngestLimits, type IngestLimits } from "@/services/ingest/limits";
import { leerTexto } from "@/services/ingest/loaders/texto";
import { leerXls } from "@/services/ingest/loaders/xls";
import { leerXlsx } from "@/services/ingest/loaders/xlsx";
import type { DocumentoLeido, FormatoDocumento, Seccion } from "@/services/ingest/types";

export { hojaLegible, type HojaLegible } from "@/services/ingest/loaders/hojaLegible";

/**
 * Dos parsers leen el archivo crudo en vez del `DocumentoLeido`: el de pólizas
 * (SheetJS, lee .xlsx y .xls) y el de la plantilla de Cifra (ExcelJS, solo
 * .xlsx). Devuelve el aviso para el usuario cuando el formato no les sirve.
 */
export function avisoFormatoNoSoportado(formato: FormatoDocumento, documentType: string): string | null {
  if (documentType === "diarios_polizas" && formato !== "xlsx" && formato !== "xls") {
    return "por ahora Cifra lee pólizas solo desde Excel. Exporta el impreso de pólizas a Excel y súbelo de nuevo";
  }
  if (documentType === "master_workbook" && formato !== "xlsx") {
    return "la plantilla de Cifra se sube en .xlsx. Ábrela en Excel, guárdala como .xlsx y súbela de nuevo";
  }
  return null;
}

/** Extensiones que se leen con el lector de texto. */
export function esArchivoDeTexto(filename: string): boolean {
  return /\.(csv|txt)$/i.test(filename);
}

/** El formato real del archivo: por extensión y, en .xls, por su contenido
 * (un .xlsx renombrado a .xls se lee como lo que es). */
export function formatoDeArchivo(buffer: Buffer, filename: string): FormatoDocumento {
  if (/\.txt$/i.test(filename)) return "txt";
  if (/\.csv$/i.test(filename)) return "csv";
  if (/\.xls$/i.test(filename) && !(buffer[0] === 0x50 && buffer[1] === 0x4b)) return "xls";
  return "xlsx";
}

/**
 * Lee el archivo una sola vez y lo entrega como `DocumentoLeido`. Hay lector de
 * Excel moderno (.xlsx/.xlsm), Excel antiguo (.xls) y texto delimitado
 * (.csv/.txt); cada formato nuevo (XML del SAT) será otro lector aquí, sin
 * tocar la detección ni el mapeo.
 */
export async function leerDocumento(
  buffer: Buffer,
  filename: string,
  limits: IngestLimits = getIngestLimits(),
): Promise<DocumentoLeido> {
  switch (formatoDeArchivo(buffer, filename)) {
    case "csv":
    case "txt":
      return leerTexto(buffer, filename, limits);
    case "xls":
      return leerXls(buffer, filename, limits);
    default:
      return leerXlsx(buffer, filename, limits);
  }
}

/** La hoja cuyo nombre contiene `sheetMatch` (sin acentos), o la primera. */
export function buscarSeccion(documento: DocumentoLeido, sheetMatch: string | null): Seccion | undefined {
  const needle = (sheetMatch ?? "").toLowerCase();
  return (
    documento.secciones.find((seccion) =>
      seccion.nombre
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .includes(needle),
    ) ?? documento.secciones[0]
  );
}
