/** Leer y escribir PNG (con pngjs). Es la única parte del pipeline que depende de una librería. */
import { PNG } from 'pngjs';
import type { RgbaImage } from './image.ts';

export function encodePng(img: RgbaImage): Buffer {
  const png = new PNG({ width: img.width, height: img.height });
  png.data = Buffer.from(img.data);
  return PNG.sync.write(png, { colorType: 6 });
}

export function decodePng(buffer: Buffer): RgbaImage {
  const png = PNG.sync.read(buffer);
  return { width: png.width, height: png.height, data: new Uint8Array(png.data) };
}
