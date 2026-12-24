/**
 * Luz para los fondos grandes. En vez de pintar un color encima (o de llenar de puntitos), la luz
 * CORRE cada color hacia su versión iluminada: el papel tapiz violeta cerca de un neón rosa pasa a
 * ciruela, y el dibujo que tiene debajo se sigue viendo. La luz va en escalones limpios, con una sola
 * franja angosta de tramado entre uno y otro.
 */
import type { PaletteName } from '../palette.ts';
import type { PixelCanvas } from '../sprites/canvas.ts';

/** A qué color pasa cada uno al subir un escalón de luz. Lo que no está, no cambia. */
export type LightRamp = Partial<Record<PaletteName, PaletteName>>;

export const PINK_LIGHT: LightRamp = {
  night_1: 'plum_1',
  night_2: 'plum_1',
  plum_1: 'plum_2',
  night_3: 'plum_2',
  plum_2: 'plum_3',
  velvet_0: 'velvet_1',
  velvet_1: 'velvet_2',
  gold_0: 'gold_1',
  gold_1: 'gold_2',
};

export const CYAN_LIGHT: LightRamp = {
  night_1: 'night_2',
  night_2: 'teal_1',
  plum_1: 'teal_1',
  night_3: 'teal_2',
  teal_1: 'teal_2',
  gold_0: 'gold_1',
};

export const GREEN_LIGHT: LightRamp = {
  felt_0: 'felt_1',
  felt_1: 'felt_2',
  felt_2: 'felt_lit',
  felt_lit: 'felt_3',
};

const DARKER_FELT: LightRamp = {
  felt_3: 'felt_lit',
  felt_lit: 'felt_2',
  felt_2: 'felt_1',
  felt_1: 'felt_0',
};
/** Sombra sobre el paño: baja un escalón el píxel. */
export function darkenFelt(c: PixelCanvas, x: number, y: number): void {
  const color = c.get(x, y);
  if (color) c.set(x, y, DARKER_FELT[color] ?? color);
}

/**
 * Ilumina una zona. `at` dice cuántos escalones sube cada píxel (con decimales): 1,5 cae justo en la
 * franja tramada entre el escalón 1 y el 2.
 */
export function relight(
  c: PixelCanvas,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  ramp: LightRamp,
  at: (x: number, y: number) => number,
  /** Qué parte de cada escalón ocupa la franja tramada (0 = corte seco). */
  band = 0.2,
): void {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const v = at(x, y);
      if (v <= 0) continue;
      const base = Math.floor(v);
      const frac = v - base;
      const steps =
        base + (frac > 0.5 + band / 2 || (frac > 0.5 - band / 2 && (x + y) % 2 === 0) ? 1 : 0);
      let color = c.get(x, y);
      for (let i = 0; i < steps && color; i++) color = ramp[color] ?? color;
      c.set(x, y, color);
    }
  }
}

export type Path = readonly (readonly [x: number, y: number])[];

/** Distancia de un punto a un conjunto de trazos. */
export function pathDistance(paths: readonly Path[], px: number, py: number): number {
  let best = Infinity;
  for (const path of paths) {
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, ay] = path[i] ?? [0, 0];
      const [bx, by] = path[i + 1] ?? [0, 0];
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(
        0,
        Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)),
      );
      best = Math.min(best, Math.hypot(ax + t * dx - px, ay + t * dy - py));
    }
  }
  return best;
}

export interface NeonColors {
  core: PaletteName;
  tube: PaletteName;
  /** Luz que deja en la pared. */
  ramp: LightRamp;
}

export const NEON_PINK: NeonColors = { core: 'pink', tube: 'rare_mythic', ramp: PINK_LIGHT };
export const NEON_CYAN: NeonColors = { core: 'white', tube: 'rare_special', ramp: CYAN_LIGHT };
export const NEON_GOLD: NeonColors = { core: 'gold_4', tube: 'neon_orange', ramp: PINK_LIGHT };

/** Un tubo de neón: núcleo claro, borde saturado y su resplandor sobre lo que hay detrás. */
export function neon(
  c: PixelCanvas,
  paths: readonly Path[],
  colors: NeonColors,
  opts: { reach?: number; power?: number; radius?: number } = {},
): void {
  const { reach = 14, power = 2, radius = 1.4 } = opts;
  const xs = paths.flatMap((p) => p.map(([x]) => x));
  const ys = paths.flatMap((p) => p.map(([, y]) => y));
  const box = [
    Math.floor(Math.min(...xs) - reach),
    Math.floor(Math.min(...ys) - reach),
    Math.ceil(Math.max(...xs) + reach),
    Math.ceil(Math.max(...ys) + reach),
  ] as const;
  const dist = (x: number, y: number) => pathDistance(paths, x + 0.5, y + 0.5);
  relight(c, ...box, colors.ramp, (x, y) => power * Math.max(0, 1 - dist(x, y) / reach));
  for (let y = box[1]; y < box[3]; y++) {
    for (let x = box[0]; x < box[2]; x++) {
      const d = dist(x, y);
      if (d < radius * 0.5) c.set(x, y, colors.core);
      else if (d < radius) c.set(x, y, colors.tube);
    }
  }
}

/** Letras de tubo: trazos en una caja de 1×1 (y hacia abajo). */
const GLYPHS: Readonly<Record<string, readonly Path[]>> = {
  G: [
    [
      [0.95, 0.18],
      [0.7, 0],
      [0.3, 0],
      [0, 0.25],
      [0, 0.75],
      [0.3, 1],
      [0.7, 1],
      [1, 0.8],
      [1, 0.52],
      [0.58, 0.52],
    ],
  ],
  A: [
    [
      [0, 1],
      [0, 0.42],
      [0.5, 0],
      [1, 0.42],
      [1, 1],
    ],
    [
      [0, 0.66],
      [1, 0.66],
    ],
  ],
  M: [
    [
      [0, 1],
      [0, 0],
      [0.5, 0.5],
      [1, 0],
      [1, 1],
    ],
  ],
  B: [
    [
      [0, 0.48],
      [0.72, 0.48],
      [1, 0.66],
      [1, 0.84],
      [0.72, 1],
      [0, 1],
      [0, 0],
      [0.65, 0],
      [0.9, 0.14],
      [0.9, 0.34],
      [0.65, 0.48],
    ],
  ],
  L: [
    [
      [0, 0],
      [0, 1],
      [0.95, 1],
    ],
  ],
  E: [
    [
      [0.95, 0],
      [0, 0],
      [0, 1],
      [0.95, 1],
    ],
    [
      [0, 0.5],
      [0.75, 0.5],
    ],
  ],
  C: [
    [
      [1, 0.2],
      [0.7, 0],
      [0.3, 0],
      [0, 0.25],
      [0, 0.75],
      [0.3, 1],
      [0.7, 1],
      [1, 0.8],
    ],
  ],
  T: [
    [
      [0, 0],
      [1, 0],
    ],
    [
      [0.5, 0],
      [0.5, 1],
    ],
  ],
  S: [
    [
      [0.98, 0.17],
      [0.7, 0],
      [0.28, 0],
      [0, 0.17],
      [0, 0.34],
      [0.28, 0.5],
      [0.72, 0.5],
      [1, 0.66],
      [1, 0.83],
      [0.72, 1],
      [0.28, 1],
      [0, 0.83],
    ],
  ],
};

/** Trazos de una palabra centrada en `cx`, con la caja de cada letra de w×h separadas `gap`. */
export function neonWord(
  word: string,
  cx: number,
  y: number,
  w: number,
  h: number,
  gap: number,
): Path[] {
  const x0 = cx - (word.length * (w + gap) - gap) / 2;
  return [...word].flatMap((ch, i) =>
    (GLYPHS[ch] ?? []).map((path) =>
      path.map(([px, py]) => [x0 + i * (w + gap) + px * w, y + py * h] as const),
    ),
  );
}
