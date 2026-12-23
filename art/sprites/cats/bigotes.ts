/**
 * Don Bigotes (Poco común): caballero crema de chaleco ciruela, monóculo con cadenita y un bigote
 * gigante enrollado que se desenrolla y vuelve de golpe, como un resorte. "Su bigote tiene su propio
 * seguro."
 */
import {
  art,
  compose,
  defineSprite,
  halfShape,
  hold,
  mirror,
  overlay,
  recolorMask,
  symmetric,
  type Rows,
} from '../dsl.ts';
import { volume } from '../volume.ts';
import {
  DECO,
  FUR,
  eyeGlossy,
  eyeSleepy,
  finish,
  iconEye,
  line,
  litHead,
  litIcon,
  pair,
  pawFront,
  poly,
  tube,
} from './deco.ts';

type TubePt = readonly [x: number, y: number, r: number];

// ---- Cabeza (36×26) -------------------------------------------------------------------------------------------
const headBase = litHead({
  ch: 'c',
  ramps: FUR.cream,
  half: 18,
  h: 26,
  inset: 2,
  top: 5,
  bottom: 24,
  nTop: 2.2,
  nBottom: 2.4,
  ear: [
    [4, 0.5],
    [3, 11],
    [13.5, 7],
  ],
  inner: [
    [5.2, 3.8],
    [5, 9.8],
    [10.5, 7.6],
  ],
  tufts: [
    [
      [4, 14],
      [0.8, 18],
      [5, 20],
    ],
  ],
});
/** Cejas tupidas: se levantan cuando el bigote salta. */
const brow = art`
  .OOOO..
  OOOUUU.
  UU..UUU
`;
const monocle = art`
  ..yyyyyy..
  .l......Y.
  l........Y
  l........Y
  y........Y
  y........Y
  y........Y
  Y........U
  .Y......U.
  ..YYYYUU..
`;
const nose = art`
  .pppP.
  .PppP.
  ..PP..
`;
const EYE = eyeGlossy('o', 'O');

function head(shut: boolean, lift: number, glint: boolean): Rows {
  let h = pair(headBase, shut ? eyeSleepy : EYE, 6, 11);
  h = overlay(h, monocle, 21, 10);
  if (glint) h = overlay(h, ['...ww', '..ww.', '.ww..', 'ww...'], 23, 12);
  h = overlay(h, brow, 6, 8 - lift);
  h = overlay(h, mirror(brow), 23, 7 - lift);
  h = overlay(h, nose, 15, 17);
  return finish(h, { y0: 4, y1: 23 });
}

// ---- Bigote (48×30): dos rulos simétricos --------------------------------------------------------------------
/** El rulo cerrado y el bigote caído, punto por punto; `t` va de 0 (enrollado) a 1 (desenrollado). */
const CURLED: readonly TubePt[] = [
  [23.5, 9, 1.6],
  [19, 11, 3],
  [13, 12, 2.8],
  [7, 11, 2.3],
  [3.1, 7.4, 1.8],
  [3.2, 3.2, 1.5],
  [6.4, 1.6, 1.2],
  [9, 3.8, 1],
  [7.6, 6, 0.8],
];
const DROPPED: readonly TubePt[] = [
  [23.5, 9, 1.6],
  [19, 11, 3],
  [13.5, 13.5, 2.8],
  [9, 16, 2.3],
  [6, 19, 1.9],
  [4, 22, 1.6],
  [3, 25, 1.3],
  [2.4, 27, 1.1],
  [3.4, 28.6, 0.8],
];

function moustache(t: number): Rows {
  const pts = CURLED.map(([ax, ay, ar], i) => {
    const [bx, by, br] = DROPPED[i] ?? [ax, ay, ar];
    return [ax + (bx - ax) * t, ay + (by - ay) * t, ar + (br - ar) * t] as const;
  });
  let half = tube(24, 32, pts, 'U');
  // Brillo de cera: el lomo de arriba, claro; la panza, oscura.
  half = half.map((row, y) =>
    [...row]
      .map((c, x) => {
        if (c !== 'U') return c;
        if (half[y - 1]?.[x] !== 'U') return 'O';
        if (half[y - 2]?.[x] !== 'U' && x > 8 && x < 19) return 'o';
        return half[y + 1]?.[x] !== 'U' ? 'A' : c;
      })
      .join(''),
  );
  return finish(symmetric(half), { left: null, right: null });
}

// ---- Cuerpo: chaleco, camisa, moño y cadena ---------------------------------------------------------------------
const W = 30;
const H = 21;
const body = (() => {
  let b = symmetric(
    // prettier-ignore
    halfShape(W / 2, [null, 7, 5, 4, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, null], 'c'),
  );
  b = volume(b, { cx: 14, cy: 10, rx: 16, ry: 13 }, FUR.cream);
  const all = { C: 'Z', c: 'Z', d: 'Z', D: 'Z' };
  b = recolorMask(
    b,
    poly(
      W,
      H,
      [
        [6, 0],
        [24, 0],
        [26, 21],
        [4, 21],
      ],
      '#',
    ),
    0,
    0,
    all,
  );
  b = recolorMask(
    b,
    poly(
      W,
      H,
      [
        [9, 0],
        [21, 0],
        [15, 11],
      ],
      '#',
    ),
    0,
    0,
    { Z: 'w' },
  );
  b = b.map((row, y) =>
    [...row]
      .map((c, x) => {
        if (c === 'Z') return x < 9 ? 'P' : x > 21 || y > 17 ? 'J' : 'Z';
        return c === 'w' && (x > 16 || y < 3) ? 'q' : c;
      })
      .join(''),
  );
  b = overlay(
    b,
    line(
      W,
      H,
      [
        [8.6, 1],
        [15, 12],
      ],
      0.7,
      'y',
    ),
  );
  b = overlay(
    b,
    line(
      W,
      H,
      [
        [21.4, 1],
        [15.2, 12],
      ],
      0.7,
      'Y',
    ),
  );
  for (const y of [13, 16]) b = overlay(b, ['ly'], 14, y);
  // Cadena del reloj, del botón al bolsillo.
  b = overlay(b, ['y......', '.l...Y.', '..yly..'], 17, 13);
  b = overlay(b, ['YYYU'], 22, 12);
  return finish(b, { y0: 8, y1: 19 });
})();
const bow = art`
  kkk....kkk
  kttkkkkrrk
  ktrrkyrrRk
  krrrkYrRRk
  krRkkkkRRk
  kkk....kkk
`;
/** Cadenita del monóculo: cuelga por detrás del bigote hasta el chaleco. */
const chain = art`
  y..
  .Y.
  .y.
  ..Y
  ..y
  ..Y
  .y.
  .Y.
  y..
`;
const paw = pawFront('c', 'd');
const tail = (sway: number): Rows =>
  finish(
    tube(
      12,
      22,
      [
        [1, 18, 2],
        [6, 18, 2.1],
        [8.4, 13, 2],
        [7.4 + sway * 0.5, 8, 1.9],
        [8 + sway, 4, 1.7],
      ],
      'c',
    ).map((row, y) =>
      [...row].map((c, x) => (c === '.' ? c : y < 7 ? 'O' : x > 7 ? 'd' : c)).join(''),
    ),
    { left: null, y0: 7, y1: 18 },
  );

interface Pose {
  dy?: number;
  shut?: boolean;
  lift?: number;
  /** 0 = enrollado, 1 = desenrollado; negativo = apretado de más por el rebote. */
  unroll?: number;
  glint?: boolean;
  sway?: number;
}

function frame({
  dy = 0,
  shut = false,
  lift = 0,
  unroll = 0,
  glint = false,
  sway = 0,
}: Pose): Rows {
  return compose(48, 48, [
    { rows: tail(sway), x: 35, y: 24 },
    { rows: body, x: 9, y: 27 },
    { rows: paw, x: 10, y: 42 },
    { rows: paw, x: 27, y: 42 },
    { rows: bow, x: 19, y: 28 },
    { rows: head(shut, lift, glint), x: 6, y: 3 + dy },
    { rows: chain, x: 36, y: 20 + dy },
    { rows: moustache(unroll), x: 0, y: 14 + dy },
  ]);
}

export const bigotes = defineSprite({
  id: 'cat_bigotes',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  animations: {
    // El bigote se desenrolla despacio, salta de vuelta, tiembla, y le brilla el monóculo.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 520),
        hold(frame({ dy: 1, sway: 1 }), 400),
        hold(frame({ unroll: 0.3, sway: 1 }), 160),
        hold(frame({ unroll: 0.65 }), 160),
        hold(frame({ unroll: 1, dy: 1 }), 420),
        hold(frame({ unroll: 0.4, lift: 1 }), 60),
        hold(frame({ unroll: -0.15, lift: 2, sway: -1 }), 110),
        hold(frame({ unroll: 0.12, lift: 2, sway: -1 }), 90),
        hold(frame({ lift: 1, glint: true, sway: -1 }), 180),
        hold(frame({}), 380),
        hold(frame({ shut: true }), 150),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 'c',
    ramps: FUR.cream,
    inset: 2,
    top: 5,
    bottom: 21,
    ear: [
      [3, 0.5],
      [2.4, 9],
      [9, 6],
    ],
    inner: [
      [4, 3],
      [4, 7.6],
      [7, 6.4],
    ],
  });
  h = pair(h, iconEye('o', 'O'), 5, 10);
  h = overlay(h, ['.yyyy.', 'l....Y', 'l....Y', 'y....Y', 'y....Y', '.YYYU.'], 14, 9);
  h = overlay(h, ['OUU'], 5, 8);
  h = overlay(h, ['pp'], 11, 14);
  h = finish(h, { y0: 5, y1: 20 });
  const half = tube(
    12,
    12,
    [
      [12, 4, 1.2],
      [8.6, 5.6, 1.8],
      [4.6, 5.4, 1.4],
      [2, 3.4, 1],
      [3, 1.4, 0.8],
      [4.6, 2.2, 0.6],
    ],
    'U',
  );
  const lit = half.map((row, y) =>
    [...row].map((c, x) => (c === 'U' && half[y - 1]?.[x] !== 'U' ? 'O' : c)).join(''),
  );
  return overlay(h, finish(symmetric(lit), { left: null, right: null }), 0, 13);
})();

export const bigotesIcon = defineSprite({
  id: 'cat_bigotes_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
