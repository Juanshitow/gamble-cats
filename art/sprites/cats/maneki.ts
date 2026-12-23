/**
 * Maneki (Especial): gato de la fortuna de porcelana, tricolor, con cascabel, una moneda koban y la pata
 * en alto. Saluda tan rápido que levanta viento y el cascabel tintinea. "Saluda tan rápido que genera
 * viento."
 */
import {
  art,
  compose,
  defineSprite,
  ellipse,
  hold,
  outline,
  overlay,
  type Layer,
  type Rows,
} from '../dsl.ts';
import { volume } from '../volume.ts';
import {
  DECO,
  FUR,
  PATCH,
  cheek,
  eyeGlossy,
  eyeHappy,
  finish,
  iconEyeShut,
  iconFace,
  litHead,
  litIcon,
  muzzle,
  pair,
  patch,
  pawFront,
  tube,
} from './deco.ts';

// ---- Cabeza (36×26) ---------------------------------------------------------------------------------------------
const headBase = (() => {
  let h = litHead({
    ch: 'w',
    ramps: FUR.white,
    half: 18,
    h: 26,
    inset: 1,
    top: 5,
    bottom: 24,
    nTop: 2.3,
    nBottom: 2.7,
    ear: [
      [4, 0.5],
      [2.4, 11],
      [13, 7],
    ],
    inner: [
      [5, 3.8],
      [4.8, 9.8],
      [10, 7.6],
    ],
    cuts: { light: 0.94, base: 0.08, shade: -0.25 },
  });
  h = patch(h, ellipse(36, 26, 6, 7, 10.5, 7.5, '#'), PATCH.orange);
  h = patch(h, ellipse(36, 26, 32, 5, 7.5, 6.5, '#'), PATCH.black);
  // Brillo de porcelana en la frente.
  return overlay(h, ['.CCC', 'CC..'], 8, 7);
})();

function head(open: boolean): Rows {
  let h = pair(headBase, open ? eyeGlossy('y', 'U') : eyeHappy, 6, 11);
  h = overlay(h, muzzle, 14, 18);
  h = pair(h, cheek, 5, 19);
  return finish(h, { y0: 8, y1: 23 });
}

// ---- Cuerpo de figurita, collar, cascabel y moneda ---------------------------------------------------------------
const body = (() => {
  let b = volume(
    ellipse(40, 24, 18, 13, 16.5, 12.5, 'w').map((r, y) => (y > 21 ? '.'.repeat(40) : r)),
    { cx: 17, cy: 11, rx: 17, ry: 14 },
    FUR.white,
  );
  b = patch(b, ellipse(40, 24, 33, 18, 7, 7, '#'), PATCH.orange);
  return finish(b, { y0: 5, y1: 21 });
})();
const collar = finish(
  art`
    ..........................
    .tttttttttttttrrrrrrrrrRR.
    ..rrrrrrrrrrrrrrrrRRRRRR..
    ...yyyyyyyyyyyyyyyYYYYY...
    ..........................
  `,
  { left: null, right: null },
);
const bell = outline(art`
  ........
  ..lyyY..
  .llyyYY.
  .UUUUUU.
  .lyAAYY.
  ..yyYY..
  ........
`);
/** Koban: moneda ovalada con su huellita, sostenida contra la panza. */
const koban = finish(
  art`
    .............
    ....lllyy....
    ..lllyyyyYY..
    .llyYyYyYyYY.
    .lyyyyyyyyYY.
    .lyyYyyYyyYY.
    .lyyYyyYyyYY.
    .lyyyYYyyyYY.
    .yyyYYYYyyYU.
    .yyyYYYYyyYU.
    .yyyyyyyyYYU.
    .yyYyYyYyYUU.
    ..YYYYYYYUU..
    ....YYUUU....
    .............
  `,
  { left: null, right: null },
);
const paw = pawFront('w', 'q');

/**
 * Brazo en alto: corto y gordito, con la mano a la altura del cachete, como en las figuritas.
 * `wave`: −1 atrás, 0 arriba, 1 adelante (la mano se dobla).
 */
function arm(wave: number): Rows {
  const tip = [
    [42.4, 21.5],
    [40.6, 20],
    [39, 21.5],
  ][wave + 1] ?? [40.6, 20];
  const [tx = 40.6, ty = 20] = tip;
  let a = tube(
    48,
    48,
    [
      [32, 34, 4.2],
      [37, 32, 4.2],
      [39.6, 27.5, 3.9],
      [tx, ty + 1, 4.3],
      [tx, ty, 4.6],
    ],
    'w',
  );
  a = a.map((row, y) =>
    [...row].map((c, x) => (c === '.' ? c : x > tx + 2.4 || (y > 30 && x > 36) ? 'q' : c)).join(''),
  );
  a = overlay(
    a,
    art`
    .P.P.
    P...P
    .ppp.
    .PPP.
  `,
    Math.round(tx) - 3,
    Math.round(ty) - 3,
  );
  return finish(a, { y0: 17, y1: 34 });
}
/** Rayitas de viento a los lados de la mano. */
const WIND: readonly Layer[][] = [
  [],
  [
    { rows: ['.www', 'w...'], x: 37, y: 12 },
    { rows: ['w.', '.w', '.w'], x: 46, y: 14 },
  ],
  [
    { rows: ['..wwww', '.w....', 'w.....'], x: 36, y: 9 },
    { rows: ['.ii', 'i..'], x: 39, y: 12 },
    { rows: ['ww.', '..w', '..w', '..w'], x: 45, y: 11 },
  ],
];

interface Pose {
  dy?: number;
  open?: boolean;
  wave?: number;
  wind?: number;
  jingle?: number;
}

function frame({ dy = 0, open = false, wave = 0, wind = 0, jingle = 0 }: Pose): Rows {
  return compose(48, 48, [
    { rows: arm(wave), x: 0, y: 0 },
    { rows: body, x: 1, y: 25 },
    { rows: head(open), x: 0, y: 2 + dy },
    { rows: collar, x: 5, y: 26 },
    { rows: koban, x: 11, y: 32 },
    { rows: bell, x: 14 + jingle, y: 28 },
    { rows: paw, x: 5, y: 37 },
    { rows: paw, x: 7, y: 42 },
    { rows: paw, x: 21, y: 42 },
    ...(WIND[wind] ?? []),
  ]);
}

export const maneki = defineSprite({
  id: 'cat_maneki',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Saluda dos veces despacio, después a toda velocidad con viento, y te mira un segundo.
    idle: {
      fps: 8,
      loop: true,
      frames: [
        hold(frame({}), 360),
        hold(frame({ wave: 1, dy: 1 }), 220),
        hold(frame({}), 160),
        hold(frame({ wave: -1, wind: 1, jingle: 1 }), 80),
        hold(frame({ wave: 1, wind: 2, jingle: -1 }), 80),
        hold(frame({ wave: -1, wind: 2, jingle: 1 }), 80),
        hold(frame({ wave: 1, wind: 2, jingle: -1 }), 80),
        hold(frame({ wave: -1, wind: 1, jingle: 1 }), 80),
        hold(frame({ open: true }), 620),
        hold(frame({ open: true, dy: 1 }), 420),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 'w',
    ramps: FUR.white,
    ear: [
      [2.5, 1.5],
      [1.6, 10],
      [9, 7],
    ],
    inner: [
      [3.5, 4.4],
      [3.4, 9],
      [6.8, 7.4],
    ],
  });
  h = patch(h, ellipse(24, 24, 4, 6, 7, 5.5, '#'), PATCH.orange);
  h = patch(h, ellipse(24, 24, 21, 4, 5, 5, '#'), PATCH.black);
  h = finish(iconFace(h, iconEyeShut), { y0: 7, y1: 20 });
  h = overlay(h, outline(['..........', '.ttrrrrRR.', '..........']), 7, 20);
  h = overlay(h, outline(['....', '.ly.', '.yY.', '....']), 10, 20);
  const hand = finish(
    art`
      .........
      ..wwwww..
      .wpwpwpq.
      .wwpppwq.
      .wwpppqq.
      ..wwwqq..
      ..wwwq...
      ..wwwq...
      .........
    `,
    { left: null, right: null },
  );
  return overlay(h, hand, 15, 14);
})();

export const manekiIcon = defineSprite({
  id: 'cat_maneki_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
