/**
 * El Gato Infinito (Cósmico): su silueta es una ventana a una galaxia espiral que gira adentro, con ojos de
 * estrella y la cola de neón en forma de ∞. Un cometa entra por una oreja y le cruza el cuerpo entero.
 * "Contiene todos los gatos. Incluso a ti."
 */
import { art, compose, defineSprite, ellipse, hold, overlay, type Rows } from '../dsl.ts';
import { DECO, finish, litHead, litIcon, pair, poly, tube, type HeadSpec } from './deco.ts';

const SHAPE = { '#': ['#', '#', '#', '#'] } as const;
const NEON = { left: 'N', right: 'm' } as const;

// ---- Silueta: gato egipcio sentado, de cuello fino y orejas altas ---------------------------------------------------
const HEAD_EARS: Pick<HeadSpec, 'ear' | 'tufts'> = {
  ear: [
    [2.6, 0.4],
    [2, 13],
    [12.4, 8],
  ],
  tufts: [
    [
      [3, 15],
      [0.6, 19],
      [6, 21],
    ],
  ],
};
const silhouette = compose(48, 48, [
  {
    rows: litHead({
      ch: '#',
      ramps: SHAPE,
      half: 16,
      h: 26,
      inset: 1,
      top: 6,
      bottom: 24,
      nTop: 2.2,
      nBottom: 2.1,
      ...HEAD_EARS,
    }),
    x: 2,
    y: 1,
  },
  {
    rows: poly(
      48,
      48,
      [
        [11, 22],
        [25, 22],
        [27, 30],
        [31.5, 38],
        [32, 46.6],
        [5, 46.6],
        [6, 36],
        [9.6, 29],
      ],
      '#',
    ),
    x: 0,
    y: 0,
  },
  { rows: ellipse(48, 48, 27, 41, 6.5, 6, '#'), x: 0, y: 0 },
]).map((r, y) => (y > 46 ? '.'.repeat(48) : r));

// ---- La galaxia -------------------------------------------------------------------------------------------------------
function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
const CORE = { x: 18, y: 35 } as const;
/** Dos brazos en espiral alrededor del pecho; `turn` 0..1 = media vuelta (ya se repite). */
function galaxyAt(x: number, y: number, turn: number, scale = 1): string {
  const dx = (x + 0.5 - CORE.x) * scale;
  const dy = (y + 0.5 - CORE.y) * scale * 1.15;
  const r = Math.hypot(dx, dy);
  if (r < 1.9) return 'w';
  if (r < 3.3) return 'l';
  if (r < 4.6) return 'p';
  const arm = Math.cos(2 * Math.atan2(dy, dx) + 5.2 * Math.log(r) - turn * Math.PI * 2);
  const v = arm - r * 0.012;
  if (v > 0.8) return r < 13 ? 'p' : 'm';
  if (v > 0.45) return r < 13 ? 'm' : 'E';
  if (v > 0.05) return 'E';
  if (v > -0.35) return '3';
  if (v > -0.75) return 'B';
  return '1';
}
function galaxy(t: number, frames: number): Rows {
  return silhouette.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch !== '#') return '.';
        const h = hash(x, y);
        if (h % 47 === 0) return ((h >>> 8) + t) % 4 === 0 ? 'l' : 'w';
        if (h % 83 === 0) return 'N';
        return galaxyAt(x, y, t / frames);
      })
      .join(''),
  );
}

/** Cometa que solo se ve adentro de la silueta: cruza de la oreja izquierda a la cadera. */
function comet(rows: Rows, step: number): Rows {
  const cx = 4 + step * 6.4;
  const cy = 4 + step * 9;
  const c = tube(
    48,
    48,
    [
      [cx - 7, cy - 10, 0.4],
      [cx, cy, 1.9],
    ],
    'N',
  );
  const core = tube(
    48,
    48,
    [
      [cx - 3, cy - 4.4, 0.4],
      [cx, cy, 1.3],
    ],
    'w',
  );
  const inside = (layer: Rows) =>
    layer.map((r, y) => [...r].map((ch, x) => (silhouette[y]?.[x] === '#' ? ch : '.')).join(''));
  return overlay(overlay(rows, inside(c)), inside(core));
}

// ---- La cara: ojos de estrella, naricita y bigotes de luz ---------------------------------------------------------------
const socket = art`
  .........
  ..kkkkk..
  .kkkkkkk.
  .kkkkkkk.
  .kkkkkkk.
  .kkkkkkk.
  .kkkkkkk.
  ..kkkkk..
  .........
`;
const STAR_EYE = {
  big: art`
    ....w....
    ....l....
    ...lwl...
    ..lwwwl..
    wlwwwwwlw
    ..lwwwl..
    ...lwl...
    ....l....
    ....w....
  `,
  small: art`
    .........
    .........
    ....l....
    ...lwl...
    ..lwwwl..
    ...lwl...
    ....l....
    .........
    .........
  `,
  shut: art`
    .........
    .........
    .........
    .........
    .l.....l.
    .ll...ll.
    ..lllll..
    .........
    .........
  `,
} as const;
const nose = art`
  .kppppk.
  ..kppk..
  lk.ll.kl
  .ll..ll.
`;
function face(rows: Rows, eye: keyof typeof STAR_EYE): Rows {
  const e = overlay(socket, STAR_EYE[eye]);
  let f = overlay(overlay(rows, e, 6, 12), e, 21, 12);
  f = overlay(f, nose, 14, 20);
  // Adentro de las orejas.
  f = overlay(f, ['p.....', 'pp....', 'ppp...', 'mppp..', 'mmpp..', '.mm...'], 6, 5);
  return overlay(f, ['.....p', '....pp', '...ppp', '..pppm', '..ppmm', '...mm.'], 24, 5);
}

// ---- La cola: tubo de neón en ∞ -----------------------------------------------------------------------------------------
const LOOP: readonly (readonly [number, number])[] = Array.from({ length: 96 }, (_, i) => {
  const s = (i / 96) * Math.PI * 2;
  const d = 1 + Math.sin(s) ** 2;
  return [38 + (8.2 * Math.cos(s)) / d, 36 + (12 * Math.sin(s) * Math.cos(s)) / d] as const;
});
const tail = (() => {
  const at = LOOP.map(([x, y]) => [x, y, 1.5] as const);
  const neon = finish(tube(48, 48, at, 'N'), { left: null, right: null });
  // El gas del tubo, más claro en el centro.
  return LOOP.reduce<Rows>((r, [x, y]) => overlay(r, ['i'], Math.floor(x), Math.floor(y)), neon);
})();
/** Un pulso de luz recorre el tubo. */
function pulse(rows: Rows, at: number): Rows {
  return Array.from({ length: 14 }, (_, i) => LOOP[(at + i) % LOOP.length] ?? [0, 0]).reduce<Rows>(
    (r, [x, y]) => overlay(r, ['w'], Math.floor(x), Math.floor(y)),
    rows,
  );
}

const FRAMES = 12;
function frame(t: number): Rows {
  let g = galaxy(t, FRAMES);
  if (t >= 4 && t < 10) g = comet(g, t - 4);
  const eye = t === 11 ? 'shut' : t % 4 === 2 ? 'small' : 'big';
  const cat = finish(face(g, eye), NEON);
  return compose(48, 48, [
    { rows: cat, x: 0, y: 0 },
    { rows: pulse(tail, t * 8), x: 0, y: 0 },
  ]);
}

export const infinito = defineSprite({
  id: 'cat_infinito',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // La galaxia gira adentro, un cometa la cruza y un pulso de luz recorre la cola.
    idle: {
      fps: 7,
      loop: true,
      frames: Array.from({ length: FRAMES }, (_, t) => hold(frame(t), 140)),
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  const shape = litIcon({
    ch: '#',
    ramps: SHAPE,
    ear: [
      [1.8, 0.8],
      [1.4, 11],
      [9, 7.4],
    ],
    tufts: [
      [
        [3, 15],
        [0.4, 18],
        [5, 20],
      ],
    ],
  });
  let h: Rows = shape.map((row, y) =>
    [...row]
      .map((c, x) => {
        if (c !== '#') return '.';
        if (hash(x + 3, y) % 37 === 0) return 'w';
        return galaxyAt(x + 6, y + 27, 0.2, 1.5);
      })
      .join(''),
  );
  const eye = overlay(
    ['.kkk.', 'kkkkk', 'kkkkk', 'kkkkk', '.kkk.'],
    ['..l..', '..w..', 'lwwwl', '..w..', '..l..'],
  );
  h = pair(h, eye, 4, 10);
  h = overlay(h, ['.pp.', 'l..l', '.ll.'], 10, 16);
  h = overlay(overlay(h, ['p.', 'pp', 'mp'], 3, 4), ['.p', 'pp', 'pm'], 19, 4);
  return finish(h, NEON);
})();

export const infinitoIcon = defineSprite({
  id: 'cat_infinito_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
