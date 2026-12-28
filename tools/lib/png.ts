/** Leer y escribir PNG. Se leen (y se escriben, si tienen muchos colores) con pngjs. */
import { crc32, deflateSync } from 'node:zlib';
import { PNG } from 'pngjs';
import type { RgbaImage } from './image.ts';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const MAX_COLORS = 256;

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/**
 * PNG con paleta: cada píxel es el número de su color y no sus cuatro componentes. Nuestro arte usa muy pocos colores, así
 * pesa ocho veces menos (pngjs no sabe escribirlos). `null` si no entran en una paleta.
 */
function encodeIndexed({ width, height, data }: RgbaImage): Buffer | null {
  const index = new Map<number, number>();
  const rows = Buffer.alloc((width + 1) * height);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const rgba = view.getUint32((y * width + x) * 4);
      let n = index.get(rgba);
      if (n === undefined) {
        if (index.size === MAX_COLORS) return null;
        index.set(rgba, (n = index.size));
      }
      rows[y * (width + 1) + x + 1] = n;
    }
  const [colors, alphas] = [Buffer.alloc(index.size * 3), Buffer.alloc(index.size)];
  for (const [rgba, n] of index) {
    colors.writeUIntBE(rgba >>> 8, n * 3, 3);
    alphas[n] = rgba & 255;
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 3, 0, 0, 0], 8);
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', head),
    chunk('PLTE', colors),
    chunk('tRNS', alphas),
    chunk('IDAT', deflateSync(rows, { level: 9, memLevel: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export function encodePng(img: RgbaImage): Buffer {
  const indexed = encodeIndexed(img);
  if (indexed) return indexed;
  const png = new PNG({ width: img.width, height: img.height });
  png.data = Buffer.from(img.data);
  return PNG.sync.write(png, { colorType: 6 });
}

export function decodePng(buffer: Buffer): RgbaImage {
  const png = PNG.sync.read(buffer);
  return { width: png.width, height: png.height, data: new Uint8Array(png.data) };
}
