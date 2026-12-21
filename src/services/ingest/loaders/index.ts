import { getIngestLimits, type IngestLimits } from "@/services/ingest/limits";
import { leerTexto } from "@/services/ingest/loaders/texto";
import { leerXlsx } from "@/services/ingest/loaders/xlsx";
import type { DocumentoLeido, Seccion } from "@/services/ingest/types";

export { hojaLegible, type HojaLegible } from "@/services/ingest/loaders/hojaLegible";

/** Las pólizas y la plantilla de Cifra se leen con parsers de Excel. */
export const NOTA_SOLO_EXCEL =
  "por ahora Cifra lee pólizas y la plantilla de Cifra solo desde Excel. Expórtalo a .xlsx y súbelo de nuevo";

/** Extensiones que se leen con el lector de texto. */
export function esArchivoDeTexto(filename: string): boolean {
  return /\.(csv|txt)$/i.test(filename);
}

/**
 * Lee el archivo una sola vez y lo entrega como `DocumentoLeido`. Hay lector de
 * Excel moderno (.xlsx/.xlsm) y de texto delimitado (.csv/.txt); cada formato
 * nuevo (.xls, XML del SAT) será otro lector aquí, sin tocar la detección ni
 * el mapeo.
 */
export async function leerDocumento(
  buffer: Buffer,
  filename: string,
  limits: IngestLimits = getIngestLimits(),
): Promise<DocumentoLeido> {
  if (esArchivoDeTexto(filename)) return leerTexto(buffer, filename, limits);
  return leerXlsx(buffer, filename, limits);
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
