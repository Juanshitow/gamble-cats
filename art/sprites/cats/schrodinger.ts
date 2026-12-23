/**
 * Gato de Schrödinger (Mítico): asomado a una caja de cartón, mitad gris claro y mitad negro, con un ojo
 * de cada universo. Se borra de a poco hasta que solo quedan el contorno, los ojos… y la duda.
 * "Está y no está en tu colección."
 */
import {
  art,
  compose,
  defineSprite,
  hold,
  mirror,
  outline,
  overlay,
  type Layer,
  type Rows,
} from '../dsl.ts';
import { volume } from '../volume.ts';
import {
  DECO,
  cheek,
  eyeHappy,
  eyeIris,
  eyeSleepy,
  finish,
  iconEyeIris,
  iconFace,
  litHead,
  litIcon,
  muzzle,
  pair,
  patch,
  pawFront,
  poly,
  type Poly,
} from './deco.ts';

/** Del lado claro al lado oscuro, sin perder la luz. */
const DARK = { q: 'n', s: 'b', S: 'b', n: 'B', p: 'P' } as const;
const PALE = { grey: { s: ['w', 'q', 's', 'S'] } } as const;

// ---- Cabeza (36×27): la mitad derecha es "la otra" ---------------------------------------------------------------
/** La costura entre los dos gatos: un rayo que baja por la frente. */
const SEAM: Poly = [
  [19, 0],
  [17, 9],
  [20, 11],
  [16.5, 16],
  [18, 19],
  [18, 27],
  [36, 27],
  [36, 0],
];
const headBase = (() => {
  const h = litHead({
    ch: 's',
    ramps: PALE.grey,
    half: 18,
    h: 27,
    inset: 2,
    top: 6,
    bottom: 25,
    nTop: 2.2,
    nBottom: 2.5,
    ear: [
      [3, 0.5],
      [3.4, 12],
      [13.5, 8],
    ],
    inner: [
      [4.6, 4],
      [5.4, 10.6],
      [10.4, 8.6],
    ],
    tufts: [
      [
        [4, 15],
        [0.6, 18.5],
        [5, 21],
      ],
    ],
    cuts: { light: 0.93, base: 0.1, shade: -0.25 },
  });
  return patch(h, poly(36, 27, SEAM, '#'), DARK);
})();

type Mood = 'open' | 'shut' | 'happy';
const LEFT = { open: eyeIris('N', 'T'), shut: eyeSleepy, happy: eyeHappy } as const;
const RIGHT = { open: eyeIris('m', 'P'), shut: eyeSleepy, happy: eyeHappy } as const;
function head(mood: Mood): Rows {
  let h = pair(headBase, LEFT[mood], 6, 12, mood === 'open' ? RIGHT.open : RIGHT[mood]);
  // Sobre el lado negro, los ojos cerrados van en claro.
  if (mood !== 'open')
    h = h.map((row, y) =>
      y > 11 && y < 20
        ? row.slice(0, 22) + row.slice(22, 30).replaceAll('k', 'q') + row.slice(30)
        : row,
    );
  h = overlay(h, muzzle, 14, 19);
  h = overlay(h, ['q', 'q'], 21, 21);
  h = pair(h, cheek, 5, 20);
  return finish(h, { y0: 10, y1: 24 });
}

// ---- Desaparecer: por encima de `cut` solo queda el contorno, punteado ---------------------------------------------
function vanish(rows: Rows, cut: number, march = 0): Rows {
  const solid = (x: number, y: number) => (rows[y]?.[x] ?? '.') !== '.';
  return rows.map((row, y) =>
    y > cut
      ? row
      : [...row]
          .map((c, x) => {
            if (c === '.') return c;
            const edge =
              !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1);
            if (edge) return (x + y * 2 + march) % 6 < 4 ? (x < 18 ? 'N' : 'm') : '.';
            // El borde que se va deshaciendo brilla.
            return y === cut
              ? 'w'
              : y === cut - 1 && x % 3 === 0
                ? 'w'
                : y === cut - 3 && x % 7 === 2
                  ? 'i'
                  : '.';
          })
          .join(''),
  );
}
/** Lo último que se va: los ojos y la sonrisa. */
const leftover = (() => {
  let r: Rows = Array.from({ length: 27 }, () => '.'.repeat(36));
  r = pair(r, LEFT.open, 6, 12, RIGHT.open);
  return overlay(r, ['..mmmm..', '........', 'm..mm..m', '.mm..mm.'], 14, 19);
})();

// ---- La caja de cartón --------------------------------------------------------------------------------------------
const box = (() => {
  let b: Rows = Array.from({ length: 18 }, (_, y) =>
    y < 1 || y > 16 ? '.'.repeat(40) : `.${'o'.repeat(38)}.`,
  );
  b = volume(b, { cx: 14, cy: 6, rx: 30, ry: 16 }, { o: ['c', 'o', 'O', 'Q'] });
  b = overlay(b, ['O'.repeat(38)], 1, 1);
  // Cinta de embalar, y el sello: una cabeza de gato con la pregunta.
  b = overlay(b, ['CCCC', 'CCCc', 'CCCc', 'C.Cc'], 18, 1);
  b = overlay(
    b,
    art`
      Q.........Q
      QQ.......QQ
      QQQQQQQQQQQ
      QQQQcccQQQQ
      QQQccQccQQQ
      QQQQQQccQQQ
      QQQQQccQQQQ
      QQQQQcQQQQQ
      QQQQQQQQQQQ
      .QQQQcQQQQ.
      ..QQQQQQQ..
    `,
    14,
    5,
  );
  // "Este lado arriba".
  b = overlay(b, ['..Q..', '.QQQ.', 'Q.Q.Q', '..Q..', '..Q..'], 5, 8);
  b = overlay(b, ['Q.Q', 'QQQ', '...', 'QQQ'], 31, 9);
  return finish(b, { y0: 2, y1: 16 });
})();
/** Fondo oscuro de la caja (se ve cuando el gato no está) y solapas abiertas. */
const inside = finish(
  [
    '.'.repeat(38),
    `.${'Q'.repeat(36)}.`,
    `.${'K'.repeat(36)}.`,
    `.${'K'.repeat(36)}.`,
    `.${'K'.repeat(36)}.`,
    '.'.repeat(38),
  ],
  { left: null, right: null },
);
const flap = finish(
  art`
    ............
    .cooo.......
    .occooo.....
    ..ooocooo...
    ...ooooooOO.
    ....oooOOOO.
    .....OOOOOQ.
    ............
  `,
  { left: null, right: null },
);

const question = outline(
  art`
    .........
    ..mmmmm..
    .mmpppmm.
    .mm...mm.
    .....mmm.
    ....mmm..
    ....mm...
    .........
    ....mm...
    ....mm...
    .........
  `,
);
const paw = pawFront('q', 's');
const pawDark = pawFront('n', 'b');

interface Pose {
  mood?: Mood;
  dy?: number;
  /** Hasta qué fila de la cabeza se borró (sin definir = entero). */
  cut?: number;
  eyes?: boolean;
  q?: number;
}
function frame({ mood = 'open', dy = 0, cut, eyes = false, q }: Pose, t: number): Rows {
  const h = head(mood);
  const gone = cut !== undefined && cut > 25;
  const layers: Layer[] = [
    { rows: inside, x: 5, y: 28 },
    { rows: flap, x: 0, y: 25 },
    { rows: mirror(flap), x: 36, y: 25 },
    { rows: cut === undefined ? h : vanish(h, cut, t), x: 6, y: 7 + dy },
  ];
  if (eyes) layers.push({ rows: leftover, x: 6, y: 7 + dy });
  layers.push(
    { rows: box, x: 4, y: 30 },
    { rows: gone ? vanish(paw, 9, t) : paw, x: 9, y: 28 },
    { rows: gone ? vanish(pawDark, 9, t + 2) : pawDark, x: 30, y: 28 },
  );
  if (q !== undefined) layers.push({ rows: question, x: 19, y: q });
  return compose(48, 48, layers);
}

export const schrodinger = defineSprite({
  id: 'cat_schrodinger',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Se borra de arriba abajo; quedan los ojos y la sonrisa, después ni eso, y vuelve como si nada.
    idle: {
      fps: 6,
      loop: true,
      frames: [
        { mood: 'open', ms: 640 },
        { mood: 'open', dy: 1, ms: 480 },
        { mood: 'shut', ms: 140 },
        { cut: 7, ms: 90 },
        { cut: 14, eyes: true, ms: 90 },
        { cut: 21, eyes: true, ms: 90 },
        { cut: 30, eyes: true, ms: 420 },
        { cut: 30, q: 15, ms: 260 },
        { cut: 30, q: 13, ms: 260 },
        { cut: 19, ms: 90 },
        { cut: 8, ms: 90 },
        { mood: 'happy', dy: 1, ms: 480 },
      ].map(({ ms, ...pose }, t) => hold(frame(pose as Pose, t), ms)),
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 's',
    ramps: PALE.grey,
    ear: [
      [2, 1.5],
      [2, 10],
      [9.5, 7],
    ],
    inner: [
      [3.2, 4.4],
      [3.6, 9],
      [7, 7.4],
    ],
  });
  h = patch(
    h,
    poly(
      24,
      24,
      [
        [12.5, 0],
        [11, 9],
        [13, 11],
        [12, 24],
        [24, 24],
        [24, 0],
      ],
      '#',
    ),
    DARK,
  );
  h = iconFace(h, iconEyeIris('N', 'T'), iconEyeIris('m', 'P'), -2);
  h = finish(h, { y0: 7, y1: 18 });
  const lid = finish(
    art`
      ........................
      .cccooooooCCCoooooOOOOO.
      .oooooooooCCcoooooOOOOO.
      .ooQQoooooooooooooOOOOQ.
      .ooQQooooooooooooOOOOOQ.
      ........................
    `,
    { left: null, right: null },
  );
  return overlay(h, lid, 0, 18);
})();

export const schrodingerIcon = defineSprite({
  id: 'cat_schrodinger_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  allowOrphans: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
