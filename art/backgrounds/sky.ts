/**
 * El cielo nocturno déco, compartido por el Árbol Cósmico (`vipSalon.ts`) y la galaxia de la revelación Cósmica
 * (`galaxy.ts`): el halo con rayos, las constelaciones con forma de gato, la luna con su gato dormido, el planeta con
 * orejas, las nubes en abanico y las estrellas.
 *
 * Los tonos van por escalones limpios (`SKY`), con una franja angosta de tramado entre uno y otro.
 */
import type { Rng } from '../../src/core/rng.ts';
import type { PaletteName } from '../palette.ts';
import type { PixelCanvas } from '../sprites/canvas.ts';
import { art, STD_LEGEND } from '../sprites/dsl.ts';
import { dome, line, paint, part, triangle, type P, type Ramp } from '../sprites/sculpt.ts';
import { catMark } from '../sprites/objectKit.ts';
import { mod } from './pieces.ts';

/** Del cielo más oscuro a la luz más fuerte. */
export const SKY: readonly PaletteName[] = [
  'ink',
  'night_1',
  'night_2',
  'plum_1',
  'plum_2',
  'plum_3',
];

/** El color del escalón `v` (con decimales: cerca de ,5 se trama con el siguiente). */
export function skyTone(x: number, y: number, v: number, band = 0.1): PaletteName {
  const base = Math.floor(v);
  const frac = v - base;
  const up = frac > 0.5 + band / 2 || (frac > 0.5 - band / 2 && mod(x + y, 2) === 0);
  return SKY[Math.max(0, Math.min(SKY.length - 1, base + (up ? 1 : 0)))] ?? 'ink';
}

/** Sube `at` escalones de luz al cielo que ya está pintado (halos, siluetas). */
export function brighten(
  c: PixelCanvas,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  at: (x: number, y: number) => number,
): void {
  for (let y = Math.floor(y0); y < y1; y++)
    for (let x = Math.floor(x0); x < x1; x++) {
      const v = at(x + 0.5, y + 0.5);
      const now = SKY.indexOf(c.get(x, y) ?? 'ink');
      if (v > 0 && now >= 0) c.set(x, y, skyTone(x, y, now + v));
    }
}

/** El cielo: un halo alrededor de (cx, cy) cortado en rayos déco. `level(d)`: cuánta luz hay a esa distancia. */
export function drawRays(
  c: PixelCanvas,
  w: number,
  h: number,
  { x: cx, y: cy }: { x: number; y: number },
  rays: number,
  level: (d: number) => number,
): void {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
      const d = Math.hypot(dx, dy);
      const ray = Math.floor((Math.atan2(dy, dx) / (Math.PI * 2)) * rays + rays + 0.5) % 2;
      c.set(x, y, skyTone(x, y, level(d) + (ray ? 0.8 : 0)));
    }
}

// ---- Estrellas -------------------------------------------------------------------------------------

/** Una estrella de cuatro puntas: `size` 0 es un puntito; 1 y 2, con brazos. */
export function star(
  c: PixelCanvas,
  x: number,
  y: number,
  size: 0 | 1 | 2 | 3,
  color: PaletteName = 'white',
): void {
  const arm: PaletteName = color === 'white' ? 'pastel_lilac' : color;
  for (let d = 1; d <= size; d++) {
    const tone = d === size && size > 1 ? 'night_3' : arm;
    for (const [dx, dy] of [
      [d, 0],
      [-d, 0],
      [0, d],
      [0, -d],
    ] as const)
      c.set(x + dx, y + dy, tone);
  }
  c.set(x, y, size === 0 ? color : 'white');
}

/** Estrellas al azar, separadas entre sí y solo donde el cielo está libre. */
export function drawStars(
  c: PixelCanvas,
  rng: Rng,
  count: number,
  w: number,
  h: number,
  free: (x: number, y: number) => boolean = () => true,
): void {
  const colors: readonly PaletteName[] = [
    'white',
    'rare_common',
    'pastel_lilac',
    'pastel_lilac',
    'gold_4',
    'pastel_blue',
  ];
  const placed: P[] = [];
  for (let tries = 0; tries < count * 12 && placed.length < count; tries++) {
    const [x, y] = [rng.int(3, w - 4), rng.int(3, h - 4)];
    if (!SKY.includes(c.get(x, y) ?? 'white') || !free(x, y)) continue;
    if (placed.some(([a, b]) => Math.hypot(a - x, b - y) < 11)) continue;
    placed.push([x, y]);
    const roll = rng.next();
    star(c, x, y, roll < 0.78 ? 0 : roll < 0.94 ? 1 : 2, rng.pick(colors));
  }
}

// ---- Constelaciones ----------------------------------------------------------------------------------

interface CatStars {
  /** Los contornos que se cierran (cabeza y cuerpo): también se rellenan apenas. */
  shapes: readonly (readonly P[])[];
  /** Trazos sueltos (la cola, una pata). */
  lines: readonly (readonly P[])[];
}

/** Cuatro gatos en una caja de 66×48: uno por palo. */
const CAT_STARS = {
  /** Sentado, de costado. */
  sitting: {
    shapes: [
      [
        [36, 14],
        [38, 2],
        [44, 7],
        [49, 7],
        [54, 2],
        [56, 14],
        [51, 21],
        [41, 21],
      ],
      [
        [41, 21],
        [28, 28],
        [22, 45],
        [48, 45],
        [51, 21],
      ],
    ],
    lines: [
      [
        [22, 45],
        [11, 43],
        [6, 33],
        [12, 26],
      ],
    ],
  },
  /** Estirándose, con la cola en alto. */
  stretching: {
    shapes: [
      [
        [4, 27],
        [5, 15],
        [11, 20],
        [16, 20],
        [22, 15],
        [23, 27],
        [18, 34],
        [9, 34],
      ],
      [
        [23, 24],
        [38, 18],
        [52, 12],
        [59, 22],
        [58, 45],
        [50, 45],
        [48, 31],
        [32, 34],
        [22, 45],
        [8, 45],
        [18, 34],
      ],
    ],
    lines: [
      [
        [52, 12],
        [61, 6],
        [58, 0],
      ],
    ],
  },
  /** Echado como un pan. */
  loaf: {
    shapes: [
      [
        [7, 21],
        [8, 8],
        [15, 13],
        [21, 13],
        [28, 8],
        [29, 21],
        [24, 29],
        [12, 29],
      ],
      [
        [29, 21],
        [44, 17],
        [57, 25],
        [60, 38],
        [54, 45],
        [11, 45],
        [8, 36],
        [12, 29],
        [24, 29],
      ],
    ],
    lines: [
      [
        [60, 38],
        [65, 30],
        [62, 22],
      ],
    ],
  },
  /** El gato de la suerte, con la patita en alto. */
  lucky: {
    shapes: [
      [
        [20, 17],
        [21, 4],
        [28, 9],
        [36, 9],
        [43, 4],
        [44, 17],
        [38, 25],
        [26, 25],
      ],
      [
        [26, 25],
        [19, 34],
        [18, 45],
        [46, 45],
        [45, 34],
        [38, 25],
      ],
    ],
    lines: [
      [
        [45, 34],
        [54, 25],
        [53, 11],
      ],
      [
        [18, 45],
        [8, 42],
        [6, 33],
      ],
    ],
  },
} as const satisfies Record<string, CatStars>;
export type CatConstellation = keyof typeof CAT_STARS;

/** ¿El punto cae dentro del polígono? */
function inside(pts: readonly P[], x: number, y: number): boolean {
  let hit = false;
  pts.forEach(([ax, ay], i) => {
    const [bx, by] = pts[(i + 1) % pts.length] ?? [ax, ay];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  });
  return hit;
}

/** Una constelación con forma de gato, centrada en (cx, cy): silueta apenas clara, líneas finas y estrellas. */
export function constellation(
  c: PixelCanvas,
  kind: CatConstellation,
  cx: number,
  cy: number,
  { scale = 1, flip = false, glow = 0.8 }: { scale?: number; flip?: boolean; glow?: number } = {},
): void {
  const { shapes, lines }: CatStars = CAT_STARS[kind];
  const at = ([x, y]: P): P => [
    Math.round(cx + (x - 33) * scale * (flip ? -1 : 1)),
    Math.round(cy + (y - 23) * scale),
  ];
  const outlines = shapes.map((s) => s.map(at));
  const box = [cx - 36 * scale, cy - 26 * scale, cx + 36 * scale, cy + 26 * scale] as const;
  brighten(c, box, (x, y) => (outlines.some((s) => inside(s, x, y)) ? glow : 0));
  const strokes = [
    ...outlines.map((s) => [...s, ...s.slice(0, 1)]),
    ...lines.map((l) => l.map(at)),
  ];
  for (const s of strokes)
    s.slice(1).forEach((b, i) => {
      const a = s[i];
      if (a) line(c, a, b, 'grey_1');
    });
  const seen = new Set<string>();
  strokes.flat().forEach(([x, y], i) => {
    const key = `${x},${y}`;
    if (seen.has(key)) return;
    seen.add(key);
    star(c, x, y, i % 3 === 1 ? 1 : 0, i % 4 === 0 ? 'gold_4' : 'white');
  });
}

// ---- La luna, el planeta y las nubes ------------------------------------------------------------------

const GOLD: Ramp = ['gold_4', 'gold_3', 'gold_2', 'gold_1'];

const SLEEPER = art`
  ...k...k................
  ..kwk.kwk....kkkkkk.....
  ..kwwkwwk.kkkwwwwwwkk...
  .kwwwwwwwkwwwwwwwwwwwk..
  .kwkkwkkwwwwwwwwwwwwwqk.
  .kwwwpwwwwwwwwwwwwwqqqk.
  .kpwwwwwpwwwwwwwwqqqqqwk
  ..kwwwwwqkwwwwqqqqqqqkwk
  ...kkkkkk.kkkkkkkkkkk.wk
  .....................kqk
  ....................kqk.
  ....................kk..
`;

/** Una luna menguante de oro con un gato blanco dormido en la curva. */
export function moonCat(c: PixelCanvas, cx: number, cy: number, r: number): void {
  brighten(c, [cx - r * 2.2, cy - r * 2.2, cx + r * 2.2, cy + r * 2.2], (x, y) => {
    const d = Math.hypot(x - cx, y - cy) / r;
    return d < 2.1 ? (2.1 - d) * 1.3 : 0;
  });
  const disc = dome(cx, cy, r, r);
  const bite = (x: number, y: number): boolean =>
    Math.hypot(x - cx - r * 0.42, y - cy + r * 0.44) < r * 0.86;
  part(c, (p) =>
    paint(p, (x, y) => (bite(x, y) ? null : disc(x, y)), { ramp: GOLD, cuts: [0.35, -0.25] }),
  );
  // Dos cráteres.
  c.ellipse(cx - r * 0.62, cy + r * 0.24, 2.4, 2, 'gold_2');
  c.ellipse(cx - r * 0.2, cy + r * 0.72, 1.8, 1.4, 'gold_1');
  c.stamp(SLEEPER, STD_LEGEND, Math.round(cx - r * 0.5), Math.round(cy + r * 0.42) - 8);
}

const PLANET: Ramp = ['pastel_blue', 'rare_special', 'teal_2', 'teal_1'];

/** Un planeta con orejas y cara de dormido, con su anillo de oro. */
export function planetCat(c: PixelCanvas, cx: number, cy: number, r: number): void {
  brighten(c, [cx - r * 2.6, cy - r * 2.6, cx + r * 2.6, cy + r * 2.6], (x, y) => {
    const d = Math.hypot(x - cx, y - cy) / r;
    return d < 2.4 ? (2.4 - d) * 1.1 : 0;
  });
  // El anillo, inclinado: la mitad de atrás, el planeta y la mitad de adelante.
  const ring = (p: PixelCanvas, front: boolean): void => {
    p.forEach((x, y) => {
      const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy - r * 0.18];
      const [u, v] = [dx * 0.96 + dy * 0.28, -dx * 0.28 + dy * 0.96];
      const d = Math.hypot(u / (r * 1.85), v / (r * 0.52));
      if (d > 1 || d < 0.76 || v > 0 !== front) return;
      p.set(x, y, d > 0.92 ? 'gold_3' : d > 0.86 ? 'gold_1' : u < 0 ? 'gold_4' : 'gold_2');
    });
  };
  part(c, (p) => ring(p, false));
  for (const s of [-1, 1] as const) {
    const at = (x: number, y: number): P => [cx + s * x * r, cy + y * r];
    part(c, (p) =>
      paint(p, triangle(at(0.82, -1.36), at(0.18, -0.86), at(0.98, -0.3)), { ramp: PLANET }),
    );
    const inner = triangle(at(0.76, -1.08), at(0.42, -0.82), at(0.84, -0.58));
    c.forEach((x, y) => {
      if (inner(x + 0.5, y + 0.5)) c.set(x, y, 'pink');
    });
  }
  part(c, (p) => paint(p, dome(cx, cy, r, r * 0.96), { ramp: PLANET, cuts: [0.45, 0] }));
  // Ojitos cerrados, nariz y cachetes.
  for (const s of [-1, 1] as const) {
    const ex = Math.round(cx + s * r * 0.42 - 0.5);
    const ey = Math.round(cy - r * 0.2);
    for (const [dx, dy] of [
      [-2, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
      [2, 0],
    ] as const)
      c.set(ex + dx, ey + dy, 'ink');
    c.hline(ex + s * 2 - 1, ey + 3, 2, 'pink');
  }
  c.hline(Math.round(cx) - 1, Math.round(cy - r * 0.02), 2, 'pink');
  part(c, (p) => ring(p, true));
}

/** Una nube déco: medio abanico de aros, con el filo dorado. */
export function fanCloud(
  c: PixelCanvas,
  cx: number,
  cy: number,
  r: number,
  rings: readonly PaletteName[],
  rim: PaletteName = 'gold_2',
): void {
  for (let y = Math.floor(cy - r - 1); y < cy; y++)
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > r + 1) continue;
      const lit = x + 0.5 - cx < r * 0.3;
      if (d > r) c.set(x, y, 'ink');
      else if (d > r - 1.2) c.set(x, y, lit ? rim : 'gold_1');
      else {
        const i = Math.floor(((r - 1.2 - d) / (r - 1.2)) * rings.length * 1.35);
        c.set(x, y, rings[Math.min(i, rings.length - 1)] ?? 'night_1');
      }
    }
}

/** Un banco de nubes contra el borde de abajo: `top(x)` dice hasta dónde sube en cada lugar. */
export function cloudBank(
  c: PixelCanvas,
  w: number,
  h: number,
  top: (x: number) => number,
  r = 24,
): void {
  const BACK: readonly PaletteName[] = ['plum_1', 'night_2', 'plum_1', 'night_1'];
  const FRONT_TONES: readonly PaletteName[] = ['plum_2', 'plum_1', 'plum_2', 'night_2'];
  const row = r * 0.62;
  const rows = Math.ceil(h / row);
  for (let k = rows; k >= -1; k--) {
    const cy = h - k * row + r * 0.4;
    for (let i = -1; i <= w / (r * 1.7) + 1; i++) {
      const cx = w / 2 + (i - Math.round(w / (r * 3.4)) + (mod(k, 2) ? 0.5 : 0)) * r * 1.7;
      if (cy - r < top(cx)) continue;
      const edge = cy - r - row < Math.max(top(cx - r * 0.85), top(cx + r * 0.85));
      fanCloud(c, cx, cy, r, edge ? FRONT_TONES : BACK, edge ? 'gold_2' : 'gold_1');
    }
  }
}

/** Marco de oro, con un filete fino adentro y un medallón con cabeza de gato en las esquinas de abajo. */
export function decoFrame(c: PixelCanvas, x0: number, y0: number, x1: number, y1: number): void {
  const lines: readonly (readonly [number, PaletteName])[] = [
    [0, 'ink'],
    [1, 'gold_1'],
    [2, 'gold_3'],
    [3, 'gold_2'],
    [4, 'ink'],
    [7, 'gold_1'],
  ];
  for (const [i, color] of lines) {
    c.hline(x0 + i, y1 - i, x1 - x0 - 2 * i + 1, color);
    c.vline(x0 + i, y0, y1 - y0 - i + 1, color);
    c.vline(x1 - i, y0, y1 - y0 - i + 1, color);
  }
  for (const cx of [x0 + 11, x1 - 10]) {
    const cy = y1 - 10;
    part(c, (p) => paint(p, dome(cx, cy, 9.5, 9.5), { ramp: GOLD, cuts: [0.5, -0.1] }));
    c.ellipse(cx, cy, 6.6, 6.6, 'gold_1');
    c.ellipse(cx, cy, 6, 6, 'velvet_1');
    c.stamp(catMark(6, 'y'), STD_LEGEND, cx - 3, cy - 3);
  }
}
