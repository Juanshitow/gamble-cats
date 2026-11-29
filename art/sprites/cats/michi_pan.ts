/**
 * Michi Pan (Común): un gato con forma de rebanada de pan. Corteza tostada alrededor,
 * miga crema con poritos, orejitas de corteza. "Horneado a la perfección."
 */
import {
  art,
  compose,
  defineSprite,
  halfShape,
  hold,
  outline,
  overlay,
  recolorMask,
  shade,
  symmetric,
  type Rows,
} from '../dsl.ts';
import { blush, eyeClosed, eyeDark, mouth, nose } from './parts.ts';

// ---- Rebanada (48×38 con margen) -------------------------------------------------------------
// Copa redonda que sobresale un poco (como el pan de molde) y lados rectos.
// prettier-ignore
const loafStarts = [
  null, null, null, null,
  12, 8, 6, 4, 3, 2, 2, 1, 1, 1, 1, 2, 3, 3,
  3, 3, 3, 3, 3, 3, 3, 3, 3, 3,
  3, 3, 3, 3, 3, 3, 3, 3, 3, 4,
  null,
];

/** La miga: la misma forma, 2 px hacia adentro (la corteza queda alrededor). */
const crumbMask = symmetric(
  halfShape(
    24,
    loafStarts.map((s, i) => (s === null || i < 6 || i > loafStarts.length - 4 ? null : s + 2)),
    '#',
  ),
);

/** Poritos de la miga, lejos de la cara. */
const PORES: readonly [number, number][] = [
  [12, 10],
  [33, 11],
  [24, 13],
  [8, 16],
  [38, 17],
  [10, 33],
  [35, 32],
  [19, 35],
  [28, 34],
];

const loaf = (() => {
  let l = symmetric(halfShape(24, loafStarts, 'o'));
  l = recolorMask(l, crumbMask, 0, 0, { o: 'c' });
  for (const [x, y] of PORES) l = overlay(l, art`qq`, x, y);
  // Corteza: tostada arriba, sombra a la derecha y abajo.
  l = shade(l, { side: 'top', depth: 2, from: 'o', to: 'O' });
  l = shade(l, { side: 'right', depth: 1, from: 'o', to: 'O' });
  l = shade(l, { side: 'bottom', depth: 1, from: 'o', to: 'O' });
  // Miga: sombra suave pegada a la corteza derecha.
  l = shade(l, { side: 'right', depth: 3, from: 'c', to: 'q' });
  return l;
})();

// ---- Orejitas de corteza (van detrás de la rebanada) ------------------------------------------
const ears = outline(
  symmetric(art`
    ........................
    ........O...............
    ........OO..............
    .......OOOO.............
    .......OpOOO............
    ......OOppOOO...........
    ......OOpppOOO..........
    ......OOOOOOOOO.........
  `),
);

// ---- Cara -------------------------------------------------------------------------------------
function face(eyes: Rows): Rows {
  let f = overlay(loaf, eyes, 13, 20);
  f = overlay(f, eyes, 29, 20);
  f = overlay(f, nose, 22, 26);
  f = overlay(f, mouth, 21, 28);
  f = overlay(f, blush, 9, 27);
  f = overlay(f, blush, 36, 27);
  return outline(f);
}

const LOAF_Y = 9;

function frame(eyes: Rows, earsDy = 0): Rows {
  return compose(48, 48, [
    { rows: ears, x: 0, y: LOAF_Y + earsDy },
    { rows: face(eyes), x: 0, y: LOAF_Y },
  ]);
}

export const michiPan = defineSprite({
  id: 'cat_michi_pan',
  group: 'gatos',
  size: [48, 48],
  animations: {
    // Respira bajando las orejitas 1 px y parpadea una vez por ciclo.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame(eyeDark), 800),
        hold(frame(eyeDark, 1), 600),
        hold(frame(eyeDark), 800),
        hold(frame(eyeClosed('c')), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ----------------------------------------------------------------
// prettier-ignore
const iconStarts = [
  null, null, null, null, null, null,
  6, 4, 3, 2, 2, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3,
  null, null,
];
const iconCrumb = symmetric(
  halfShape(
    12,
    iconStarts.map((s, i) => (s === null || i < 8 || i > 20 ? null : s + 1)),
    '#',
  ),
);

const iconRows = (() => {
  let l = symmetric(halfShape(12, iconStarts, 'o'));
  l = recolorMask(l, iconCrumb, 0, 0, { o: 'c' });
  l = shade(l, { side: 'top', depth: 1, from: 'o', to: 'O' });
  l = shade(l, { side: 'right', depth: 1, from: 'o', to: 'O' });
  const eye = art`
    wk
    kk
    kk
  `;
  l = overlay(l, eye, 7, 13);
  l = overlay(l, eye, 15, 13);
  l = overlay(
    l,
    art`
      .pp.
      k..k
      .kk.
    `,
    10,
    16,
  );
  const iconEars = symmetric(art`
    ............
    ...O........
    ...OO.......
    ..OpOO......
    ..OOOOO.....
  `);
  return compose(24, 24, [
    { rows: outline(iconEars), x: 0, y: 3 },
    { rows: outline(l), x: 0, y: 0 },
  ]);
})();

export const michiPanIcon = defineSprite({
  id: 'cat_michi_pan_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
