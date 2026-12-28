/**
 * Imágenes RGBA en memoria y conversión desde el DSL / el lienzo. Lógica pura (sin disco),
 * para poder testearla.
 */
import { PALETTE, PALETTE_NAMES, type PaletteName } from '../../art/palette.ts';
import type { PixelCanvas } from '../../art/sprites/canvas.ts';
import type { Legend, Rows } from '../../art/sprites/dsl.ts';

export interface RgbaImage {
  width: number;
  height: number;
  /** 4 bytes por píxel (R, G, B, A), fila por fila. */
  data: Uint8Array;
}

export function createImage(width: number, height: number): RgbaImage {
  return { width, height, data: new Uint8Array(width * height * 4) };
}

const RGB_CACHE = new Map<PaletteName, readonly [number, number, number]>();

export function paletteRgb(name: PaletteName): readonly [number, number, number] {
  let rgb = RGB_CACHE.get(name);
  if (!rgb) {
    const n = Number.parseInt(PALETTE[name].slice(1), 16);
    rgb = [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
    RGB_CACHE.set(name, rgb);
  }
  return rgb;
}

export function setPixel(img: RgbaImage, x: number, y: number, color: PaletteName | null): void {
  const i = (y * img.width + x) * 4;
  if (color === null) {
    img.data[i] = img.data[i + 1] = img.data[i + 2] = img.data[i + 3] = 0;
    return;
  }
  const [r, g, b] = paletteRgb(color);
  img.data[i] = r;
  img.data[i + 1] = g;
  img.data[i + 2] = b;
  img.data[i + 3] = 255;
}

/** Filas del DSL → imagen. Asume filas ya validadas. */
export function renderRows(rows: Rows, legend: Legend): RgbaImage {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const img = createImage(w, h);
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => setPixel(img, x, y, legend[ch] ?? null));
  });
  return img;
}

export function renderCanvas(canvas: PixelCanvas, scale = 1): RgbaImage {
  const img = createImage(canvas.width * scale, canvas.height * scale);
  canvas.forEach((x, y, color) => {
    for (let dy = 0; dy < scale; dy++)
      for (let dx = 0; dx < scale; dx++) setPixel(img, x * scale + dx, y * scale + dy, color);
  });
  return img;
}

/** Silueta: cada píxel opaco pasa a blanco (en el juego se tiñe del color que se quiera). */
export function silhouette(img: RgbaImage): RgbaImage {
  const out = createImage(img.width, img.height);
  for (let i = 0; i < img.data.length; i += 4) {
    if ((img.data[i + 3] ?? 0) === 0) continue;
    out.data[i] = out.data[i + 1] = out.data[i + 2] = out.data[i + 3] = 255;
  }
  return out;
}

/** Copia `src` dentro de `dst` con su esquina en (x, y). */
export function blit(dst: RgbaImage, src: RgbaImage, x: number, y: number): void {
  for (let sy = 0; sy < src.height; sy++) {
    const from = sy * src.width * 4;
    dst.data.set(src.data.subarray(from, from + src.width * 4), ((y + sy) * dst.width + x) * 4);
  }
}

/** Huella del contenido, para detectar frames idénticos y guardarlos una sola vez en el atlas. */
export function imageKey(img: RgbaImage): string {
  // FNV-1a de 32 bits + tamaño: suficiente para deduplicar; ante colisión se compara byte a byte.
  let hash = 0x811c9dc5;
  for (const byte of img.data) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${img.width}x${img.height}:${hash.toString(16)}`;
}

export function sameImage(a: RgbaImage, b: RgbaImage): boolean {
  if (a.width !== b.width || a.height !== b.height) return false;
  for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) return false;
  return true;
}

const PALETTE_BY_RGB = new Map<number, PaletteName>(
  PALETTE_NAMES.map((name) => {
    const [r, g, b] = paletteRgb(name);
    return [(r << 16) | (g << 8) | b, name];
  }),
);

/**
 * Revisa que una imagen (p. ej. un PNG dibujado a mano) use solo colores de la paleta y
 * transparencia total o nula (sin semitransparencias). Devuelve hasta `max` errores.
 */
export function paletteErrors(img: RgbaImage, at: string, max = 10): string[] {
  const errors: string[] = [];
  for (let y = 0; y < img.height && errors.length < max; y++) {
    for (let x = 0; x < img.width && errors.length < max; x++) {
      const i = (y * img.width + x) * 4;
      const a = img.data[i + 3] ?? 0;
      if (a === 0) continue;
      const rgb =
        ((img.data[i] ?? 0) << 16) | ((img.data[i + 1] ?? 0) << 8) | (img.data[i + 2] ?? 0);
      if (a !== 255) {
        errors.push(`${at} (${x},${y}): semitransparente (alfa ${a}); usa 0 o 255`);
      } else if (!PALETTE_BY_RGB.has(rgb)) {
        errors.push(
          `${at} (${x},${y}): #${rgb.toString(16).padStart(6, '0')} no está en la paleta`,
        );
      }
    }
  }
  return errors;
}

/** Recorta un rectángulo de una imagen (para partir tiras de frames). */
export function cropImage(img: RgbaImage, x: number, y: number, w: number, h: number): RgbaImage {
  const out = createImage(w, h);
  for (let yy = 0; yy < h; yy++) {
    const from = ((y + yy) * img.width + x) * 4;
    out.data.set(img.data.subarray(from, from + w * 4), yy * w * 4);
  }
  return out;
}
