/**
 * Copias tramadas de una imagen, para hacerla "aparecer" sin transparencias parciales
 * (ARTE_Y_SONIDO.md §8): primero 1 de cada 4 píxeles, luego 1 de cada 2, luego la imagen entera.
 * Se generan una vez al cargar, en memoria (no hace falta descargar más imágenes).
 */
import type { Textures } from 'phaser';

/** Pasos del tramado: sufijo de la textura y qué píxeles se quedan. */
export const DITHER_STEPS = [
  { suffix: '_25', keep: (x: number, y: number) => x % 2 === 0 && y % 2 === 0 },
  { suffix: '_50', keep: (x: number, y: number) => (x + y) % 2 === 0 },
] as const;

/** Claves de las texturas de cada paso, de la más rala a la imagen completa. */
export function ditherKeys(key: string): string[] {
  return [...DITHER_STEPS.map((s) => key + s.suffix), key];
}

export function addDitheredCopies(textures: Textures.TextureManager, key: string): void {
  const source = textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const { width, height } = source;
  for (const step of DITHER_STEPS) {
    const copyKey = key + step.suffix;
    if (textures.exists(copyKey)) continue;
    const tex = textures.createCanvas(copyKey, width, height);
    if (!tex) continue;
    const ctx = tex.getContext();
    ctx.drawImage(source, 0, 0);
    const img = ctx.getImageData(0, 0, width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!step.keep(x, y)) img.data[(y * width + x) * 4 + 3] = 0;
      }
    }
    ctx.putImageData(img, 0, 0);
    tex.refresh();
  }
}

/** Matriz de Bayer 4×4: el orden en que se prenden los píxeles de un tramado. */
const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

/**
 * Una baldosa de 4×4 con `level` de sus 16 píxeles pintados de `color` (el resto transparente),
 * para tapar la pantalla de a poco con un `tileSprite`. Se genera una vez, en memoria.
 */
export function ditherTile(
  textures: Textures.TextureManager,
  color: string,
  level: number,
): string {
  const key = `dither_${color.replace('#', '')}_${level}`;
  if (textures.exists(key)) return key;
  const tex = textures.createCanvas(key, 4, 4);
  if (!tex) return key;
  const ctx = tex.getContext();
  ctx.fillStyle = color;
  BAYER_4.forEach((row, y) =>
    row.forEach((v, x) => {
      if (v < level) ctx.fillRect(x, y, 1, 1);
    }),
  );
  tex.refresh();
  return key;
}
