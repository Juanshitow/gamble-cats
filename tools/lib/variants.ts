/**
 * Variantes de los gatos (docs/GDD.md §3), generadas por `npm run art` a partir de su `idle`.
 * Cada gato recibe dos animaciones más en el atlas, con el mismo nombre que la variante:
 *
 * - `golden` (dorado): cada color pasa a la rampa dorada según lo claro que es, y al final de
 *   cada vuelta un brillo diagonal recorre el sprite.
 * - `holo` (holográfico): los colores pasan a bandas diagonales de arcoíris que avanzan en cada
 *   fotograma (la paleta "cicla"), mientras el gato sigue haciendo su `idle`.
 *
 * El contorno y los negros (tinta) se conservan para que el dibujo se siga leyendo, y todo sale
 * de la paleta. Lógica pura (sin disco), para poder testearla.
 */
import type { PaletteName } from '../../art/palette.ts';
import type { SourceAnim, SourceFrame, SpriteSource } from './atlas.ts';
import { createImage, setPixel, type RgbaImage } from './image.ts';

/** Nombres de las animaciones de variante (coinciden con `VariantId` de src/data/variants.ts). */
export const VARIANT_ANIMS = ['golden', 'holo'] as const;

/** Luminosidad percibida (0 = negro, 1 = blanco). */
function luminance(r: number, g: number, b: number): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Por debajo de esto el color se deja como está: contornos, pupilas y sombras más oscuras. */
const INK_LUMINANCE = 0.15;

function rgbAt(img: RgbaImage, i: number): number {
  return ((img.data[i] ?? 0) << 16) | ((img.data[i + 1] ?? 0) << 8) | (img.data[i + 2] ?? 0);
}

function lumOf(rgb: number): number {
  return luminance((rgb >> 16) & 0xff, (rgb >> 8) & 0xff, rgb & 0xff);
}

/**
 * "Rango" de cada color del gato: qué tan claro es comparado con el resto de sus píxeles (0 = el
 * más oscuro, 1 = el más claro), contando cuántos píxeles ocupa en todos sus frames. Así un gato
 * blanco y uno negro terminan igual de dorados, cada uno con su sombreado.
 */
export function colorRanks(images: readonly RgbaImage[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const img of images) {
    for (let i = 0; i < img.data.length; i += 4) {
      if ((img.data[i + 3] ?? 0) === 0) continue;
      const rgb = rgbAt(img, i);
      if (lumOf(rgb) < INK_LUMINANCE) continue;
      counts.set(rgb, (counts.get(rgb) ?? 0) + 1);
    }
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const ranks = new Map<number, number>();
  let before = 0;
  for (const [rgb, n] of [...counts].sort((a, b) => lumOf(a[0]) - lumOf(b[0]) || a[0] - b[0])) {
    ranks.set(rgb, total > 0 ? (before + n / 2) / total : 0);
    before += n;
  }
  return ranks;
}

/**
 * Recolorea cada píxel opaco que no es tinta con `pick` (que recibe su posición y el rango de su
 * color). `null` en `pick` deja el color original.
 */
function recolorImage(
  img: RgbaImage,
  ranks: ReadonlyMap<number, number>,
  pick: (x: number, y: number, rank: number) => PaletteName | null,
): RgbaImage {
  const out = createImage(img.width, img.height);
  out.data.set(img.data);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4;
      if ((img.data[i + 3] ?? 0) === 0) continue;
      const rank = ranks.get(rgbAt(img, i));
      if (rank === undefined) continue;
      const color = pick(x, y, rank);
      if (color) setPixel(out, x, y, color);
    }
  }
  return out;
}

/** Duración de cada frame de una animación en ms (la propia, o la de sus fps). */
function frameDurations(anim: SourceAnim): number[] {
  const base = Math.round(1000 / anim.fps);
  return anim.frames.map((f) => f.ms ?? base);
}

// ---- Dorado ------------------------------------------------------------------------------------

/** Rampa dorada: [rango máximo, color]. Lo más claro de cada gato queda en `gold_4`. */
const GOLD_RAMP: readonly [number, PaletteName][] = [
  [0.1, 'gold_1'],
  [0.33, 'gold_2'],
  [0.85, 'gold_3'],
];

export function goldenColor(rank: number): PaletteName {
  return GOLD_RAMP.find(([max]) => rank < max)?.[1] ?? 'gold_4';
}

export function toGolden(img: RgbaImage, ranks: ReadonlyMap<number, number>): RgbaImage {
  return recolorImage(img, ranks, (_x, _y, rank) => goldenColor(rank));
}

/** El brillo: una franja diagonal (x + y) que cruza el sprite en `SHINE.steps` fotogramas. */
export const SHINE = { steps: 8, ms: 40, core: 2, edge: 2 } as const;

function shineFrame(golden: RgbaImage, step: number): RgbaImage {
  const span = golden.width + golden.height + SHINE.core + SHINE.edge;
  const pos = Math.round((step / (SHINE.steps - 1)) * span) - SHINE.core - SHINE.edge;
  return recolorImage(golden, colorRanks([golden]), (x, y) => {
    const d = x + y - pos;
    if (d >= 0 && d < SHINE.core) return 'white';
    if (d >= SHINE.core && d < SHINE.core + SHINE.edge) return 'gold_4';
    return null;
  });
}

export function goldenAnim(idle: SourceAnim): SourceAnim {
  const durations = frameDurations(idle);
  const ranks = colorRanks(idle.frames.map((f) => f.image));
  const frames: SourceFrame[] = idle.frames.map((f, i) => ({
    image: toGolden(f.image, ranks),
    ms: durations[i] ?? 100,
  }));
  const first = frames[0]?.image;
  if (first) {
    for (let s = 0; s < SHINE.steps; s++) {
      frames.push({ image: shineFrame(first, s), ms: SHINE.ms });
    }
  }
  return { name: 'golden', fps: idle.fps, loop: true, frames };
}

// ---- Holográfico -------------------------------------------------------------------------------

/** Bandas del arcoíris, cada una con el tono más oscuro que usa en las sombras. */
const RAINBOW: readonly [PaletteName, PaletteName][] = [
  ['velvet_3', 'velvet_2'],
  ['neon_orange', 'fur_orange_1'],
  ['gold_3', 'gold_2'],
  ['rare_uncommon', 'felt_3'],
  ['rare_special', 'rare_epic'],
  ['rare_epic', 'night_3'],
  ['rare_mythic', 'velvet_3'],
];
/** Ancho de cada banda diagonal, en píxeles de x + y. */
const BAND = 4;
/** Duración buscada de cada frame holográfico (el número de frames es múltiplo de 7). */
export const HOLO_TICK_MS = 100;
const HOLO_MAX_CYCLES = 4;

/** Lo más oscuro de cada gato (por rango) usa el tono de sombra de su banda. */
const HOLO_SHADOW_RANK = 0.25;

export function holoColor(x: number, y: number, rank: number, phase: number): PaletteName {
  const n = RAINBOW.length;
  const band = (((Math.floor((x + y) / BAND) - phase) % n) + n) % n;
  const [light, dark] = RAINBOW[band] ?? RAINBOW[0] ?? ['white', 'white'];
  return rank < HOLO_SHADOW_RANK ? dark : light;
}

export function toHolo(
  img: RgbaImage,
  ranks: ReadonlyMap<number, number>,
  phase: number,
): RgbaImage {
  return recolorImage(img, ranks, (x, y, rank) => holoColor(x, y, rank, phase));
}

/**
 * Recorre el `idle` en pasos de ~100 ms (un múltiplo de 7 frames, para que el arcoíris dé
 * vueltas enteras y el bucle no salte) y en cada paso corre las bandas una posición.
 */
export function holoAnim(idle: SourceAnim): SourceAnim {
  const durations = frameDurations(idle);
  const ranks = colorRanks(idle.frames.map((f) => f.image));
  const total = durations.reduce((a, b) => a + b, 0);
  const n = RAINBOW.length;
  const cycles = Math.min(HOLO_MAX_CYCLES, Math.max(1, Math.round(total / (HOLO_TICK_MS * n))));
  const count = cycles * n;
  const tick = total / count;
  const frames: SourceFrame[] = [];
  for (let k = 0; k < count; k++) {
    // Qué frame del idle se ve en el instante k × tick.
    let t = k * tick;
    let index = 0;
    while (index < durations.length - 1 && t >= (durations[index] ?? 0)) {
      t -= durations[index] ?? 0;
      index++;
    }
    const source = idle.frames[index]?.image ?? idle.frames[0]?.image;
    if (!source) break;
    frames.push({ image: toHolo(source, ranks, k), ms: Math.round(tick) });
  }
  return { name: 'holo', fps: idle.fps, loop: true, frames };
}

/** Le suma al sprite sus animaciones `golden` y `holo`, hechas a partir de su `idle`. */
export function withVariants(source: SpriteSource): SpriteSource {
  const idle = source.animations.find((a) => a.name === 'idle');
  if (!idle) throw new Error(`${source.id}: sin animación "idle" para generar sus variantes`);
  return { ...source, animations: [...source.animations, goldenAnim(idle), holoAnim(idle)] };
}
