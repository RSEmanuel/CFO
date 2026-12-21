import { AppError } from "@/auth/errors";
import type { IngestLimits } from "@/services/ingest/limits";
import type { Celda, DocumentoLeido, FormatoDocumento } from "@/services/ingest/types";

/**
 * Lector de texto delimitado (.csv y .txt). Entrega el mismo `DocumentoLeido`
 * que el lector de Excel, con una sola sección. Las cifras se convierten a
 * número aquí, para que el mapeo nunca reciba "$1,234.56" o "(500)" como texto
 * (`optionalNumber` lo volvería 0 sin avisar). Las fechas se quedan como texto,
 * igual que en los reportes de CONTPAQi exportados a Excel.
 */

const DELIMITADORES = [",", ";", "\t", "|"] as const;
type Delimitador = (typeof DELIMITADORES)[number];

const NOMBRE_DELIMITADOR: Record<Delimitador, string> = {
  ",": "coma",
  ";": "punto y coma",
  "\t": "tabulador",
  "|": "barra vertical",
};

/** Texto decodificado y la codificación con que se leyó. */
export function decodificar(buffer: Buffer): { texto: string; codificacion: string } {
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return { texto: buffer.subarray(3).toString("utf8"), codificacion: "utf-8" };
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return { texto: new TextDecoder("utf-16le").decode(buffer.subarray(2)), codificacion: "utf-16" };
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    return { texto: new TextDecoder("utf-16be").decode(buffer.subarray(2)), codificacion: "utf-16" };
  }
  try {
    return { texto: new TextDecoder("utf-8", { fatal: true }).decode(buffer), codificacion: "utf-8" };
  } catch {
    // Las exportaciones de CONTPAQi y de Excel en Windows suelen venir en Windows-1252.
    return { texto: new TextDecoder("windows-1252").decode(buffer), codificacion: "windows-1252" };
  }
}

/** Parte el texto en filas y celdas respetando comillas dobles (RFC 4180). */
export function partirFilas(texto: string, delimitador: string | null): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = "";
  let entreComillas = false;
  let i = 0;
  const cerrarFila = () => {
    fila.push(celda);
    filas.push(fila);
    fila = [];
    celda = "";
  };
  while (i < texto.length) {
    const c = texto[i]!;
    if (entreComillas) {
      if (c === '"') {
        if (texto[i + 1] === '"') {
          celda += '"';
          i += 2;
          continue;
        }
        entreComillas = false;
        i += 1;
        continue;
      }
      celda += c;
      i += 1;
      continue;
    }
    if (c === '"' && celda.trim() === "" && delimitador !== null) {
      entreComillas = true;
      celda = "";
      i += 1;
      continue;
    }
    if (delimitador !== null && c === delimitador) {
      fila.push(celda);
      celda = "";
      i += 1;
      continue;
    }
    if (c === "\r" || c === "\n") {
      cerrarFila();
      i += c === "\r" && texto[i + 1] === "\n" ? 2 : 1;
      continue;
    }
    celda += c;
    i += 1;
  }
  if (celda !== "" || fila.length > 0) cerrarFila();
  return filas;
}

/**
 * El delimitador que parte las filas con más columnas de forma pareja. Si
 * ninguno aparece, el archivo se lee como una sola columna.
 */
export function detectarDelimitador(texto: string): Delimitador | null {
  const muestra = texto.split(/\r\n|\r|\n/).filter((linea) => linea.trim() !== "").slice(0, 200).join("\n");
  let mejor: { delimitador: Delimitador; puntaje: number } | null = null;
  for (const delimitador of DELIMITADORES) {
    const conteos = partirFilas(muestra, delimitador).map((fila) => fila.length - 1);
    const conDelimitador = conteos.filter((conteo) => conteo > 0);
    if (conDelimitador.length === 0) continue;
    const frecuencias = new Map<number, number>();
    for (const conteo of conDelimitador) frecuencias.set(conteo, (frecuencias.get(conteo) ?? 0) + 1);
    const [moda, veces] = [...frecuencias.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]!;
    // Filas que comparten el número de columnas más común, por cuántas columnas da.
    const puntaje = veces * moda + conDelimitador.length / conteos.length;
    if (!mejor || puntaje > mejor.puntaje) mejor = { delimitador, puntaje };
  }
  return mejor?.delimitador ?? null;
}

/** "1,234.56" (punto decimal, el de México) o "1.234,56" (coma decimal). */
export function detectarSeparadorDecimal(celdas: string[]): "." | "," {
  let punto = 0;
  let coma = 0;
  for (const bruta of celdas) {
    const valor = bruta.trim().replace(/^\(|\)$/g, "").replace(/^[-+]?\$?\s*/, "");
    if (/^\d{1,3}(,\d{3})+\.\d+$/.test(valor) || /^\d+\.\d{1,2}$/.test(valor)) punto += 1;
    else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(valor) || /^\d+,\d{1,2}$/.test(valor)) coma += 1;
  }
  return coma > punto ? "," : ".";
}

/**
 * Convierte el texto de una celda en número cuando es claramente una cifra:
 * signo, "$", separadores de miles, paréntesis o signo al final para
 * negativos. Lo demás se queda como texto: códigos de cuenta ("1105-0001"),
 * folios con ceros a la izquierda ("000123") y fechas.
 */
export function aCifra(bruta: string, decimal: "." | ","): number | null {
  let valor = bruta.trim();
  if (valor === "") return null;
  let negativo = false;
  if (/^\(.*\)$/.test(valor)) {
    negativo = true;
    valor = valor.slice(1, -1).trim();
  }
  if (/-$/.test(valor)) {
    negativo = !negativo;
    valor = valor.slice(0, -1).trim();
  }
  const signo = valor.match(/^([-+])\s*/);
  if (signo) {
    if (signo[1] === "-") negativo = !negativo;
    valor = valor.slice(signo[0].length);
  }
  valor = valor.replace(/^\$\s*/, "");
  const miles = decimal === "." ? "," : ".";
  const conMiles = new RegExp(`^\\d{1,3}(\\${miles}\\d{3})+(\\${decimal}\\d+)?$`);
  const simple = new RegExp(`^\\d+(\\${decimal}\\d+)?$`);
  if (!conMiles.test(valor) && !simple.test(valor)) return null;
  // "0123" es un código o folio, no una cifra; "0" y "0.50" sí son cifras.
  if (/^0\d/.test(valor)) return null;
  const normal = valor.split(miles).join("").replace(decimal, ".");
  const numero = Number(normal);
  if (!Number.isFinite(numero)) return null;
  return negativo ? -numero : numero;
}

function formatoDe(filename: string): FormatoDocumento {
  return /\.txt$/i.test(filename) ? "txt" : "csv";
}

function nombreSeccion(filename: string): string {
  const base = filename.replace(/^.*[\\/]/, "").replace(/\.(csv|txt)$/i, "").trim();
  return base || "Hoja1";
}

export async function leerTexto(buffer: Buffer, filename: string, limits: IngestLimits): Promise<DocumentoLeido> {
  const { texto, codificacion } = decodificar(buffer);
  if (texto.includes("\u0000")) {
    throw new AppError(
      "VALIDATION_ERROR",
      `${filename}: no parece un archivo de texto. Expórtalo de nuevo como CSV o TXT.`,
      400,
    );
  }
  const delimitador = detectarDelimitador(texto);
  const brutas = partirFilas(texto, delimitador);
  if (brutas.length > limits.maxRows) {
    throw new AppError("VALIDATION_ERROR", `${filename}: excede los límites de filas o columnas.`, 413);
  }
  if (brutas.some((fila) => fila.length > limits.maxColumns)) {
    throw new AppError("VALIDATION_ERROR", `${filename}: excede los límites de filas o columnas.`, 413);
  }
  const decimal = detectarSeparadorDecimal(brutas.flat());
  const filas: Celda[][] = brutas.map((fila) => {
    const celdas: Celda[] = fila.map((bruta) => {
      const limpio = bruta.trim();
      if (limpio === "") return null;
      return aCifra(limpio, decimal) ?? limpio;
    });
    // Igual que Excel: una fila sin valores no tiene celdas.
    while (celdas.length > 0 && celdas[celdas.length - 1] === null) celdas.pop();
    return celdas;
  });
  while (filas.length > 0 && filas[filas.length - 1]!.length === 0) filas.pop();

  const avisos: string[] = [];
  if (codificacion === "windows-1252") {
    avisos.push("El archivo venía en codificación de Windows; Cifra lo convirtió para respetar los acentos.");
  }
  if (delimitador === null && filas.some((fila) => fila.length > 0)) {
    avisos.push("Cifra no encontró separador de columnas; leyó cada renglón como una sola columna.");
  }
  if (decimal === ",") {
    avisos.push("Las cifras usan coma decimal (1.234,56); Cifra las leyó así.");
  }
  return {
    formato: formatoDe(filename),
    secciones: [{ nombre: nombreSeccion(filename), filas }],
    metadatos: {
      codificacion,
      delimitador: delimitador ? NOMBRE_DELIMITADOR[delimitador] : "ninguno",
      separadorDecimal: decimal === "," ? "coma" : "punto",
    },
    avisos,
  };
}
