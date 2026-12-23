/**
 * Piezas compartidas de los gatos del estilo "art déco felino con neón" (docs/ARTE_Y_SONIDO.md §15):
 * cabezas con volumen y silueta propia, ojos, hocicos, patitas y el acabado de contorno + neón.
 * Reemplaza a `parts.ts` (del que solo queda la cabeza de la silueta desconocida).
 */
import {
  art,
  blobStarts,
  halfShape,
  mirror,
  outline,
  overlay,
  polygon,
  recolor,
  recolorMask,
  stroke,
  symmetric,
  TRANSPARENT,
  width,
  type Legend,
  type Rows,
} from '../dsl.ts';
import { rimLight, softOutline, volume, type Cuts, type Ramps } from '../volume.ts';

export type Pt = readonly [x: number, y: number];
export type Poly = readonly Pt[];

/** Colores extra que comparten los gatos nuevos (se suman a la leyenda estándar). */
export const DECO: Legend = {
  A: 'gold_0',
  B: 'night_2',
  D: 'fur_cream_0',
  E: 'rare_epic',
  H: 'rare_uncommon',
  J: 'plum_1',
  K: 'line_warm',
  L: 'pastel_lilac',
  M: 'pastel_mint',
  N: 'rare_special',
  P: 'plum_3',
  Q: 'fur_orange_0',
  T: 'teal_2',
  X: 'teal_1',
  Z: 'plum_2',
  d: 'fur_cream_1',
  i: 'pastel_blue',
  m: 'rare_mythic',
  n: 'fur_black_1',
  v: 'velvet_0',
};

/** Rampas de pelaje (luz · base · sombra · fondo), por carácter base. */
export const FUR = {
  white: { w: ['w', 'w', 'q', 's'] },
  grey: { s: ['q', 's', 'S', 'n'] },
  smoke: { S: ['s', 'S', 'b', 'B'] },
  black: { b: ['n', 'b', 'b', 'B'] },
  cream: { c: ['C', 'c', 'd', 'D'] },
  orange: { o: ['c', 'o', 'O', 'Q'] },
  brown: { O: ['o', 'O', 'Q', 'K'] },
  gold: { y: ['l', 'y', 'Y', 'U'] },
  violet: { E: ['L', 'E', 'Z', 'J'] },
} as const satisfies Record<string, Ramps>;

export function poly(w: number, h: number, pts: Poly, ch: string): Rows {
  return polygon(
    w,
    h,
    pts.map(([x, y]) => [x, y]),
    ch,
  );
}

/** Rayas de atigrado para `drop`: un tono más oscuro donde pasa cada línea. */
export function stripes(
  w: number,
  h: number,
  lines: readonly Poly[],
  radius = 1,
): (x: number, y: number) => number {
  const masks = lines.map((pts) => line(w, h, pts, radius, '#'));
  return (x, y) => (masks.some((m) => m[y]?.[x] === '#') ? 1 : 0);
}

export function line(w: number, h: number, pts: Poly, radius: number, ch: string): Rows {
  return stroke(
    w,
    h,
    pts.map(([x, y]) => [x, y]),
    radius,
    ch,
  );
}

/** Tubo que pasa por varios puntos, cada uno con su radio: colas, bigotes y mechones que se afinan. */
export function tube(
  w: number,
  h: number,
  pts: readonly (readonly [x: number, y: number, r: number])[],
  ch: string,
): Rows {
  const steps = 14;
  const discs = pts.slice(1).flatMap(([bx, by, br], i) => {
    const [ax, ay, ar] = pts[i] ?? [bx, by, br];
    return Array.from({ length: steps + 1 }, (_, s) => {
      const t = s / steps;
      return [ax + (bx - ax) * t, ay + (by - ay) * t, ar + (br - ar) * t] as const;
    });
  });
  return Array.from({ length: h }, (_, y) => {
    let row = '';
    for (let x = 0; x < w; x++)
      row += discs.some(([cx, cy, r]) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r)
        ? ch
        : TRANSPARENT;
    return row;
  });
}

export interface HeadSpec {
  /** Carácter base del pelaje y sus tonos. */
  ch: string;
  ramps: Ramps;
  /** Mitad del ancho y alto del lienzo. */
  half: number;
  h: number;
  /** Cabeza: margen a los costados, primera y última fila, y qué tan cuadrada es arriba y abajo. */
  inset: number;
  top: number;
  bottom: number;
  nTop?: number;
  nBottom?: number;
  /** Oreja izquierda (se espeja) y su interior rosado. */
  ear: Poly;
  inner?: Poly;
  /** Mechones y cachetes del lado izquierdo (se espejan). */
  tufts?: readonly Poly[];
  cuts?: Cuts;
  drop?: (x: number, y: number) => number;
}

const HEAD_CUTS: Cuts = { light: 0.94, base: 0.12, shade: -0.22 };

/** Cabeza simétrica con volumen, sin cara ni contorno. */
export function litHead(s: HeadSpec): Rows {
  let half = halfShape(
    s.half,
    blobStarts(s.half - s.inset, s.h, s.top, s.bottom, s.nTop ?? 2.2, s.nBottom ?? 2.6).map((v) =>
      v === null ? null : v + s.inset,
    ),
    s.ch,
  );
  for (const p of [s.ear, ...(s.tufts ?? [])]) half = overlay(half, poly(s.half, s.h, p, s.ch));
  const cy = (s.top + s.bottom) / 2;
  let h = volume(
    symmetric(half),
    { cx: s.half - 1, cy, rx: s.half, ry: (s.bottom - s.top) / 2 + 2.5 },
    s.ramps,
    s.drop,
    s.cuts ?? HEAD_CUTS,
  );
  if (s.inner) {
    // Adentro de la oreja: rosa, con sombra ciruela contra el borde de arriba.
    const mask = poly(s.half, s.h, s.inner, 'p').map((row, y, all) =>
      [...row]
        .map((c, x) => (c === 'p' && (all[y - 1]?.[x] !== 'p' || row[x - 1] !== 'p') ? 'P' : c))
        .join(''),
    );
    h = overlay(overlay(h, mask), mirror(mask), s.half);
  }
  return h;
}

/** Pone la misma pieza a los dos lados (sin espejarla: el brillo queda siempre arriba-izquierda). */
export function pair(rows: Rows, piece: Rows, x: number, y: number, right = piece): Rows {
  const w = width(rows);
  return overlay(overlay(rows, piece, x, y), right, w - x - width(right), y);
}

export interface FinishOptions {
  /** Luz de neón de cada lado (`null` = sin luz). */
  left?: string | null;
  right?: string | null;
  y0?: number;
  y1?: number;
}

/** Acabado: contorno, filo de neón celeste/rosa y contorno cálido del lado de la luz. */
export function finish(
  rows: Rows,
  { left = 'i', right = 'p', y0 = 0, y1 = rows.length }: FinishOptions = {},
): Rows {
  let r = outline(rows);
  if (left) r = rimLight(r, { side: 'left', ch: left, lines: 'kK', y0, y1 });
  if (right) r = rimLight(r, { side: 'right', ch: right, lines: 'kK', y0, y1 });
  return softOutline(r, 'k', 'K');
}

// ---- Ojos (8×8), hocicos y cachetes -------------------------------------------------------------

/** Ojo oscuro con un reflejo de color abajo (`a` claro, `z` oscuro). */
export function eyeGlossy(a: string, z: string): Rows {
  return recolor(
    art`
      ..kkkk..
      .kkkkkk.
      kwwwkkkk
      kwwwkkkk
      kwwkkkkk
      kzkkkkzk
      .kzaawk.
      ..kkkk..
    `,
    { a, z },
  );
}

/** Ojo con iris de color y pupila grande. */
export function eyeIris(a: string, z: string): Rows {
  return recolor(
    art`
      ..kkkk..
      .kzzzzk.
      kwwkkkzk
      kwwkkkak
      kakkkkak
      kakkkkak
      .kaaawk.
      ..kkkk..
    `,
    { a, z },
  );
}

/** Ojo cerrado: pestaña que cae (dormido) o sube (contento). */
export const eyeSleepy = art`
  ........
  ........
  ........
  ........
  k......k
  kk....kk
  .kkkkkk.
  ........
`;
export const eyeHappy = art`
  ........
  ........
  ........
  ..kkkk..
  .kk..kk.
  kk....kk
  k......k
  ........
`;

/** Nariz y boquita (8×4). */
export const muzzle = art`
  ..PppP..
  ...PP...
  K..KK..K
  .KK..KK.
`;
export const cheek = art`
  p.p
  .p.
`;

/** Patita vista de frente (9×6 con contorno): `a` pelo, `z` sombra. */
export function pawFront(a: string, z: string): Rows {
  return softOutline(
    outline(
      recolor(
        art`
          .........
          ..aaaaz..
          .aaaaazz.
          .aKaaKzz.
          ..KaaKz..
          .........
        `,
        { a, z },
      ),
    ),
    'k',
    'K',
  );
}

// ---- Pelotas de pelo ----------------------------------------------------------------------------

export interface FurBlobSpec {
  w: number;
  h: number;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** Cuántos mechones tiene el borde y cuánto giraron (en mechones). */
  tufts: number;
  spin: number;
  /** Largo de los mechones del borde, en proporción al radio (se repiten en ronda). */
  lengths: readonly number[];
  /** Tonos de la luz a la sombra y a qué distancia de la luz termina cada uno. */
  tones: string;
  ends: readonly number[];
  /** Cuánto se meten los mechones en el límite entre tonos. */
  ruffle: number;
}

/** Diente de sierra 0..1: el mechón crece y corta de golpe, como peinado por el giro. */
function tuftAt(angle: number, n: number, spin: number): { size: number; index: number } {
  const t = (angle / (2 * Math.PI)) * n + spin;
  const f = t - Math.floor(t);
  return { size: f < 0.7 ? f / 0.7 : (1 - f) / 0.3, index: ((Math.floor(t) % n) + n) % n };
}

/** Pelota de pelo: el borde, y también el límite entre luz y sombra, son mechones. */
export function furBlob(s: FurBlobSpec): Rows {
  return Array.from({ length: s.h }, (_, y) => {
    let row = '';
    for (let x = 0; x < s.w; x++) {
      const dx = (x + 0.5 - s.cx) / s.rx;
      const dy = (y + 0.5 - s.cy) / s.ry;
      const edge = tuftAt(Math.atan2(dy, dx), s.tufts, s.spin);
      const long = s.lengths[edge.index % s.lengths.length] ?? 0;
      if (Math.hypot(dx, dy) > 1 + long * edge.size) {
        row += TRANSPARENT;
        continue;
      }
      const lx = dx + 0.36;
      const ly = dy + 0.46;
      const wave = tuftAt(Math.atan2(ly, lx), Math.round(s.tufts * 1.5), s.spin * 1.5).size;
      const lit = Math.hypot(lx, ly) - s.ruffle * wave;
      const tone = s.ends.findIndex((end) => lit < end);
      row += s.tones[tone < 0 ? s.tones.length - 1 : tone] ?? TRANSPARENT;
    }
    return row;
  });
}

// ---- Íconos (24×24) -----------------------------------------------------------------------------

/** Ojos de ícono (4×4): oscuro con un reflejo de color, o con iris y pupila. */
export function iconEye(a: string, z: string): Rows {
  return recolor(
    art`
      kkkk
      kwkk
      kkkz
      kzaa
    `,
    { a, z },
  );
}
export function iconEyeIris(a: string, z: string): Rows {
  return recolor(
    art`
      kkkk
      awkz
      akkz
      kaak
    `,
    { a, z },
  );
}
export const iconEyeShut = art`
  ....
  k..k
  .kk.
  ....
`;
export const iconMuzzle = art`
  .pp.
  K..K
  .KK.
`;

export type IconSpec = Omit<HeadSpec, 'half' | 'h' | 'inset' | 'top' | 'bottom'> &
  Partial<Pick<HeadSpec, 'inset' | 'top' | 'bottom'>>;

/** Cabeza de ícono con volumen: 24×24, sin cara ni contorno. */
export function litIcon(spec: IconSpec): Rows {
  return litHead({ half: 12, h: 24, inset: 1, top: 6, bottom: 21, ...spec });
}

/** Ojos y hocico en su lugar (`dy` los baja si la cabeza está más abajo). */
export function iconFace(rows: Rows, eye: Rows, right = eye, dy = 0): Rows {
  return overlay(pair(rows, eye, 5, 12 + dy, right), iconMuzzle, 10, 16 + dy);
}

// ---- Manchas y efectos --------------------------------------------------------------------------

/** Manchas de pelaje blanco → otro color, sin perder la sombra que ya tiene. */
export const PATCH = {
  orange: { w: 'o', q: 'O', s: 'Q' },
  black: { w: 'b', q: 'b', s: 'B' },
} as const;

/** Lo mismo sobre pelaje crema (Mamá). */
export const PATCH_CREAM = {
  orange: { C: 'o', c: 'o', d: 'O', D: 'Q' },
  black: { C: 'n', c: 'b', d: 'b', D: 'B' },
} as const;

/** Pinta una mancha solo sobre el pelaje, respetando la sombra. */
export function patch(rows: Rows, mask: Rows, map: Readonly<Record<string, string>>): Rows {
  return recolorMask(rows, mask, 0, 0, map);
}

/** Destello de 5×5: chico y grande. */
export const GLINT = {
  small: art`
    .....
    ..w..
    .wlw.
    ..w..
    .....
  `,
  big: art`
    ..w..
    ..w..
    wwwww
    ..w..
    ..w..
  `,
} as const;
