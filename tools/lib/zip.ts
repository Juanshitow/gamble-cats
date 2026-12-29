/** Arma un ZIP en memoria. Sin tipos de Node, para poder probarlo con Vitest: quien lo usa le pasa el compresor. */

export interface ZipFile {
  /** Ruta dentro del ZIP, con `/`. */
  path: string;
  data: Uint8Array;
}

const LOCAL_HEADER = 0x04034b50;
const CENTRAL_HEADER = 0x02014b50;
const END_OF_DIRECTORY = 0x06054b50;
/** Versión 2.0 del formato: carpetas y deflate. */
const VERSION = 20;
/** Las rutas van en UTF-8. */
const UTF8_FLAG = 0x0800;
const STORED = 0;
const DEFLATED = 8;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let bit = 0; bit < 8; bit++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** La fecha como la guarda un ZIP: de a 2 segundos y desde 1980. */
function dosTime(date: Date): { time: number; day: number } {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    day: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/** Escribe números de 2 y 4 bytes, uno detrás de otro. */
function record(size: number, fields: [bytes: 2 | 4, value: number][]): Uint8Array {
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  let at = 0;
  for (const [bytes, value] of fields) {
    if (bytes === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += bytes;
  }
  return out;
}

export function buildZip(
  files: readonly ZipFile[],
  deflate: (data: Uint8Array) => Uint8Array,
  date: Date,
): Uint8Array {
  const { time, day } = dosTime(date);
  const parts: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (const { path, data } of files) {
    const name = new TextEncoder().encode(path);
    const packed = deflate(data);
    // Lo que ya viene comprimido (webp, ogg) a veces crece: va tal cual.
    const smaller = packed.length < data.length;
    const body = smaller ? packed : data;
    const common: [2 | 4, number][] = [
      [2, VERSION],
      [2, UTF8_FLAG],
      [2, smaller ? DEFLATED : STORED],
      [2, time],
      [2, day],
      [4, crc32(data)],
      [4, body.length],
      [4, data.length],
      [2, name.length],
      [2, 0], // sin campos extra
    ];
    parts.push(record(30, [[4, LOCAL_HEADER], ...common]), name, body);
    directory.push(
      record(46, [
        [4, CENTRAL_HEADER],
        [2, VERSION],
        ...common,
        [2, 0], // sin comentario
        [2, 0], // disco 0
        [2, 0], // atributos internos
        [4, 0], // atributos del sistema
        [4, offset],
      ]),
      name,
    );
    offset += 30 + name.length + body.length;
  }
  const directorySize = directory.reduce((sum, { length }) => sum + length, 0);
  const end = record(22, [
    [4, END_OF_DIRECTORY],
    [2, 0],
    [2, 0],
    [2, files.length],
    [2, files.length],
    [4, directorySize],
    [4, offset],
    [2, 0],
  ]);

  const out = new Uint8Array(offset + directorySize + end.length);
  let at = 0;
  for (const part of [...parts, ...directory, end]) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
