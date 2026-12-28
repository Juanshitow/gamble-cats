/**
 * El Barón Zarpas en el Catdex (el gato secreto del final): el mismo persa plateado de melena y bigotes enroscados, con
 * su cuello altísimo... y un delantal. Friega un vaso, lo mira brillar y suspira. "Era el dueño del casino."
 */
import {
  art,
  compose,
  defineSprite,
  halfShape,
  hold,
  overlay,
  symmetric,
  type Rows,
} from '../dsl.ts';
import { volume, type Ramps } from '../volume.ts';
import { DECO, finish, litHead, litIcon, pair, pawFront, poly, tube, type Poly } from './deco.ts';

/** Plateado: más claro que el Magnate, con la sombra lila. */
const SILVER: Ramps = { q: ['w', 'q', 's', 'S'] };

// ---- El cuello de la capa (48×40): dos pétalos detrás de la cabeza ------------------------------------------------------
const petal = (pts: Poly, ch: string): Rows => {
  const left = poly(24, 40, pts, ch);
  return symmetric(left);
};
const collar = (() => {
  // prettier-ignore
  const gold: Poly = [[1, 0], [0.5, 12], [3, 28], [9, 40], [20, 40], [13, 16], [7, 6]];
  // prettier-ignore
  const red: Poly = [[2.6, 4], [2.2, 13], [5, 28], [11, 40], [19, 40], [11.6, 17], [6.6, 9]];
  // prettier-ignore
  const deep: Poly = [[5.4, 12], [6, 24], [12, 40], [19, 40], [11, 19]];
  const c = overlay(overlay(petal(gold, 'y'), petal(red, 'r')), petal(deep, 'R'));
  return finish(c, { left: 'l', right: 'm', y0: 1, y1: 22 });
})();

// ---- Cabeza (40×30): melena de persa, ancha y en punta ----------------------------------------------------------------------
const mane: readonly Poly[] = [
  // prettier-ignore
  [[5, 12], [0.6, 14.5], [4, 19]],
  // prettier-ignore
  [[4, 16], [0, 20.5], [6, 23]],
  // prettier-ignore
  [[5, 20], [2, 26], [10, 26]],
  // prettier-ignore
  [[9, 23], [8, 29.4], [15, 26]],
  // prettier-ignore
  [[14, 24], [15, 30], [21, 26]],
];
const headBase = overlay(
  litHead({
    ch: 'q',
    ramps: SILVER,
    half: 20,
    h: 30,
    inset: 3.4,
    top: 5,
    bottom: 26,
    nTop: 2.3,
    nBottom: 2.5,
    // prettier-ignore
    ear: [[5.4, 0.6], [5, 11], [14, 6.6]],
    // prettier-ignore
    inner: [[6.6, 3.4], [6.8, 9.6], [11, 7]],
    tufts: mane,
  }),
  // Las rayas de humo de la frente.
  art`
    s...SS...s
    ss..SS..ss
    .s..SS..s.
    .....S....
  `,
  15,
  6,
);
const muzzleWhite = art`
  ..wwww..wwww..
  .wwwwwwwwwwww.
  wwwwwwwwwwwwwq
  .wwwwwwwwwwqq.
  ..qwwwwwwqqq..
  ....qqqqqq....
`;
/** Párpado pesado, ahora de cansado: cae hacia afuera. */
const eyeOpen = art`
  ........
  .kkkkkk.
  kSSSSSSk
  kkkkkkkk
  kwwkkyyk
  kywkkyyk
  .kykkYk.
  ..kkkk..
`;
const eyeRight = art`
  ........
  .kkkkkk.
  kSSSSSSk
  kkkkkkkk
  kywwkyyk
  kyykkyyk
  .kykkYk.
  ..kkkk..
`;
const eyeShut = art`
  ........
  ........
  ........
  ........
  k......k
  kk....kk
  .kkkkkk.
  ........
`;
const nose = art`
  .PppP.
  ..PP..
  ..KK..
  .K..K.
  K....K
`;
/** El mostacho: nace en el hocico, se afina y se enrosca (`droop`: caído, cuando suspira). */
function moustache(droop: boolean): Rows {
  const pts = droop
    ? ([
        [18.6, 4.6, 1],
        [14.5, 6.4, 1.5],
        [10, 9, 1.2],
        [8, 12.4, 0.8],
      ] as const)
    : ([
        [18.6, 5.6, 1],
        [14, 8, 1.6],
        [8.6, 7.8, 1.3],
        [4.4, 5, 1],
        [4.6, 1.8, 0.8],
        [7.4, 1.6, 0.7],
        [7.8, 3.8, 0.6],
      ] as const);
  return finish(symmetric(tube(20, 15, pts, 'w')), { left: null, right: null });
}
const CURLED = moustache(false);
const DROOPED = moustache(true);

function head(shut: boolean, sigh: boolean): Rows {
  let h = pair(headBase, shut ? eyeShut : eyeOpen, 8, 9, shut ? eyeShut : eyeRight);
  h = overlay(h, muzzleWhite, 13, 17);
  h = finish(h, { y0: 6, y1: 25 });
  h = overlay(h, sigh ? DROOPED : CURLED, 0, 14);
  return overlay(h, nose, 17, 17);
}

// ---- Cuerpo: el saco morado, el medallón y el delantal -------------------------------------------------------------------
const body = (() => {
  const W = 40;
  const coat = symmetric(
    // prettier-ignore
    halfShape(W / 2, [null, 7, 5, 4, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1, null], 'Z'),
  );
  let b = volume(coat, { cx: 18, cy: 8, rx: 20, ry: 11 }, { Z: ['P', 'Z', 'J', 'J'] });
  // El delantal, con sus tiras.
  // prettier-ignore
  b = overlay(b, poly(W, 15, [[13, 0], [27, 0], [31, 15], [9, 15]], 'w'));
  // prettier-ignore
  b = overlay(b, poly(W, 15, [[24, 0], [27, 0], [31, 15], [26, 15]], 'q'));
  return finish(b, { left: 'N', right: 'm', y0: 3, y1: 13 });
})();

// ---- El vaso, el trapo y las patas -------------------------------------------------------------------------------------------
function glass(glint: boolean): Rows {
  const g = art`
    ............
    .iiiiiiiiii.
    .iNNNNNNNNi.
    .iwNNNNNNTi.
    .iwNNNNNNTi.
    ..iwNNNNTi..
    ..iwNNNNTi..
    ..iwNNNNTi..
    ..iiNNNTTi..
    ...iiiiii...
    ............
  `;
  const shine = ['....ww', '...ww.', '..ww..', '.ww...', 'ww....'];
  return finish(glint ? overlay(g, shine, 3, 3) : g, { left: null, right: null });
}
const GLASS = glass(false);
const GLINT = glass(true);
const cloth = finish(
  art`
    ...........
    ..CCCCCC...
    .CCCCCCCdd.
    .CtCtCtCtd.
    .CCCCCCCdd.
    .dCCCCCddd.
    ..CCdCCdd..
    ...d..dd...
    ...........
  `,
  { left: null, right: null },
);
const paw = pawFront('w', 'q');
const sparkle = art`
  ..w..
  ..w..
  wwlww
  ..w..
  ..w..
`;

interface Pose {
  dy?: number;
  shut?: boolean;
  /** Suspira: los bigotes se le caen. */
  sigh?: boolean;
  /** Dónde va el trapo; `null` = lo apartó para mirar el vaso. */
  rub?: readonly [x: number, y: number] | null;
  glint?: boolean;
  star?: boolean;
}

function frame({ dy = 0, shut = false, sigh = false, rub = [0, 0], glint, star }: Pose): Rows {
  const [rx, ry] = rub ?? [9, 4];
  return compose(48, 48, [
    { rows: collar, x: 0, y: 1 },
    { rows: body, x: 4, y: 33 },
    { rows: head(shut, sigh), x: 4, y: 5 + dy },
    { rows: glint ? GLINT : GLASS, x: 15, y: 36 },
    { rows: paw, x: 9, y: 40 },
    { rows: cloth, x: 23 + rx, y: 36 + ry },
    { rows: paw, x: 26 + rx, y: 39 + ry },
    ...(star ? [{ rows: sparkle, x: 23, y: 34 }] : []),
  ]);
}

export const baron = defineSprite({
  id: 'cat_baron',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  allowOrphans: true,
  animations: {
    // Friega de un lado al otro, mira el vaso contra la luz (brilla), y suspira.
    idle: {
      fps: 6,
      loop: true,
      frames: [
        hold(frame({}), 170),
        hold(frame({ rub: [-3, 1] }), 170),
        hold(frame({ dy: 1 }), 170),
        hold(frame({ rub: [-3, 1], dy: 1 }), 170),
        hold(frame({}), 170),
        hold(frame({ rub: [-3, 1] }), 170),
        hold(frame({ rub: null }), 260),
        hold(frame({ rub: null, glint: true }), 130),
        hold(frame({ rub: null, star: true }), 260),
        hold(frame({ rub: null, shut: true, sigh: true, dy: 1 }), 620),
        hold(frame({ rub: null }), 260),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) --------------------------------------------------------------------------
const iconRows = (() => {
  // prettier-ignore
  const wing = overlay(
    symmetric(poly(12, 24, [[0.6, 1], [1, 12], [5, 24], [11, 24], [6, 8]], 'y')),
    symmetric(poly(12, 24, [[2, 5], [2.4, 13], [6, 24], [11, 24], [6, 10]], 'r')),
  );
  let h = litIcon({
    ch: 'q',
    ramps: SILVER,
    inset: 2.4,
    top: 6,
    bottom: 21,
    // prettier-ignore
    ear: [[3.4, 2], [3, 10], [9, 7]],
    // prettier-ignore
    inner: [[4.4, 4.6], [4.4, 8.6], [7, 7.2]],
    // prettier-ignore
    tufts: [[[3, 11], [0.6, 15], [4, 17]], [[3, 15], [1.4, 20.5], [8, 21]], [[7, 19], [8, 23], [12, 21]]],
  });
  h = overlay(h, ['s.SS.s', '..SS..'], 9, 7);
  h = pair(h, ['kkkk', 'SSSS', 'kwky', '.ky.'], 5, 11, ['kkkk', 'SSSS', 'ywky', '.ky.']);
  h = finish(h, { y0: 7, y1: 20 });
  // El mostacho, enroscado en las puntas.
  h = overlay(
    h,
    art`
      .KKK........KKK.
      KwwwK.pppp.KwwwK
      KwKwKK.PP.KKwKwK
      KwKKwwwKKwwwKKwK
      KwwwwwwwwwwwwwwK
      .KKwwwwKKwwwwKK.
      ...KKKK..KKKK...
    `,
    4,
    14,
  );
  return overlay(finish(wing, { left: null, right: 'm', y0: 1, y1: 10 }), h);
})();

export const baronIcon = defineSprite({
  id: 'cat_baron_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
