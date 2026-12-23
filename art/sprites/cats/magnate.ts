/**
 * El Magnate (Épico): británico azul de cachetes enormes, frac, monóculo y bastón con cabeza de gato. Se
 * levanta la galera para saludar y debajo guarda un fajo de billetes. "Compró el casino. Dos veces."
 */
import {
  art,
  compose,
  defineSprite,
  halfShape,
  hold,
  overlay,
  recolorMask,
  symmetric,
  type Rows,
} from '../dsl.ts';
import { volume } from '../volume.ts';
import {
  DECO,
  FUR,
  cheek,
  finish,
  line,
  litHead,
  litIcon,
  pair,
  pawFront,
  poly,
  tube,
} from './deco.ts';

// ---- Cabeza (42×25): baja y ancha, con papada --------------------------------------------------------------------------
const headBase = overlay(
  litHead({
    ch: 's',
    ramps: FUR.grey,
    half: 20,
    h: 25,
    inset: 2,
    top: 5,
    bottom: 23,
    nTop: 2.4,
    nBottom: 2.6,
    ear: [
      [3.6, 1.5],
      [3, 12],
      [13, 7],
    ],
    inner: [
      [4.8, 4.4],
      [4.8, 10],
      [10, 7.6],
    ],
    tufts: [
      [
        [4, 12],
        [0.4, 19],
        [8, 23],
      ],
    ],
  }),
  art`
    ..CCCC..CCCC..
    .CCCCCCCCCCCC.
    CCCCCCCCCCCCqq
    CCCCCCCCCCCqqq
    .qCCCCCqqqqqq.
    ..qqqq..qqqq..
  `,
  13,
  17,
);
/** Ojos de sobrado: el párpado recto cae hasta la mitad. */
const eyeOpen = art`
  ........
  kkkkkkkk
  kllkkyyk
  kllkkyyk
  klykkyYk
  .kykkYk.
  ..kkkk..
`;
const eyeShut = art`
  ........
  ........
  ........
  k......k
  kk....kk
  .kkkkkk.
  ........
`;
const snout = art`
  ..PppP..
  ...PP...
  K..KK...
  .KK..KKK
`;
const monocle = art`
  ..yyyyyy..
  .l......Y.
  l........Y
  l........Y
  l........Y
  y........Y
  y........Y
  y........Y
  .Y......U.
  ..YYYYUU..
`;

function head(shut: boolean, glint: boolean): Rows {
  let h = pair(headBase, shut ? eyeShut : eyeOpen, 8, 10);
  h = overlay(h, monocle, 23, 8);
  if (glint) h = overlay(h, ['...ww', '..ww.', '.ww..', 'ww...'], 25, 10);
  h = overlay(h, snout, 16, 17);
  h = pair(h, cheek, 7, 18);
  return finish(h, { y0: 5, y1: 23 });
}
const chain = art`
  y.
  .Y
  .y
  .Y
  y.
  Y.
`;

// ---- Galera y billetes ----------------------------------------------------------------------------------------------------
const hat = finish(
  art`
    ..............................
    ......nnbbbbbbbbbbbbbbBB......
    .....nnbbbbbbbbbbbbbbbbBB.....
    .....nnbbbbbbbbbbbbbbbbBB.....
    ......nbbbbbbbbbbbbbbbBB......
    ......nbbbbbbbbbbbbbbbBB......
    ......nbbbbbbbbbbbbbbbBB......
    ......ttrrrrrrryyrrrrRRv......
    ......trrrrrrrylYYrrrRRv......
    ......nbbbbbbbbbbbbbbbBB......
    ..nnnnbbbbbbbbbbbbbbbbbBBBBB..
    .nnnbbbbbbbbbbbbbbbbbbbbbBBBB.
    ...BBBBBBBBBBBBBBBBBBBBBBBB...
    ..............................
  `,
  { left: 'i', right: 'm', y0: 1, y1: 10 },
);
const bills = finish(
  art`
    ..................
    ...MMHHHHHHHhhh...
    ..HMhhhyyhhhhhgg..
    ..hhhhhyyhhhhhgg..
    ..MMHHHyYHHHhhhh..
    ..hhhhhyYhhhhhgg..
    ..MMHHHyYHHHhhhh..
    ..hhhhhyYhhhhggg..
    ..gggggYUggggGGG..
    ..................
  `,
  { left: null, right: null },
);

// ---- Cuerpo: frac, camisa, corbata de moño y reloj --------------------------------------------------------------------------
const W = 40;
const H = 19;
const body = (() => {
  let b = symmetric(
    // prettier-ignore
    halfShape(W / 2, [null, 7, 5, 4, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, null], 'b'),
  );
  b = volume(b, { cx: 18, cy: 9, rx: 20, ry: 13 }, FUR.black);
  const coat = { n: 'w', b: 'w', B: 'w' };
  b = recolorMask(
    b,
    poly(
      W,
      H,
      [
        [11, 0],
        [29, 0],
        [24, 19],
        [16, 19],
      ],
      '#',
    ),
    0,
    0,
    coat,
  );
  b = b.map((row, y) =>
    [...row].map((c, x) => (c === 'w' && (x > 21 || y < 3) ? 'q' : c)).join(''),
  );
  // Solapas de raso y botones de oro.
  b = overlay(
    b,
    line(
      W,
      H,
      [
        [11, 1],
        [16.4, 18],
      ],
      1.1,
      'n',
    ),
  );
  b = overlay(
    b,
    line(
      W,
      H,
      [
        [29, 1],
        [23.6, 18],
      ],
      1.1,
      'B',
    ),
  );
  for (const y of [9, 13]) b = overlay(b, ['ly'], 19, y);
  b = overlay(b, ['y.......', '.l....Y.', '..yyYY..'], 22, 12);
  return finish(b, { left: 'N', right: 'm', y0: 5, y1: 17 });
})();
const bow = art`
  kkk....kkk
  kttkkkkrrk
  ktrrkyrrRk
  krrrkYrRRk
  krRkkkkRRk
  kkk....kkk
`;

// ---- Bastón, patas y el brazo que levanta la galera ----------------------------------------------------------------------------
const cane = (() => {
  const rod = Array.from({ length: 17 }, (_, y) => (y > 14 ? 'kYUk' : 'knbk'));
  const knob = finish(
    art`
      .........
      .l.....Y.
      .ll...yY.
      .lyyyyyY.
      .lkyykyY.
      .yyyyyYY.
      ..yYYYU..
      .........
    `,
    { left: null, right: null },
  );
  return compose(9, 25, [
    { rows: rod, x: 2, y: 8 },
    { rows: knob, x: 0, y: 0 },
  ]);
})();
const paw = pawFront('s', 'S');
function hatArm(lift: number): Rows {
  const y = 15 - lift;
  return finish(
    tube(
      48,
      48,
      [
        [41, 40, 3],
        [44.4, 33, 2.8],
        [43.6, 24, 2.6],
        [40, y + 4, 2.6],
        [36.5, y, 3],
      ],
      'b',
    ).map((row, j) =>
      [...row]
        .map((c, x) =>
          c === '.' ? c : j < y + 3 ? (x > 38 ? 's' : 'q') : j < y + 5 ? 'w' : x < 41 ? 'n' : c,
        )
        .join(''),
    ),
    { left: null, right: 'm', y0: 18, y1: 40 },
  );
}

interface Pose {
  dy?: number;
  shut?: boolean;
  glint?: boolean;
  /** Cuánto levantó la galera; `null` = las dos patas abajo. */
  lift?: number | null;
}

function frame({ dy = 0, shut = false, glint = false, lift = null }: Pose): Rows {
  return compose(48, 48, [
    { rows: body, x: 4, y: 30 },
    { rows: bow, x: 19, y: 32 },
    { rows: head(shut, glint), x: 4, y: 10 + dy },
    { rows: chain, x: 37, y: 27 + dy },
    ...(lift === null ? [] : [{ rows: bills, x: 15, y: 9 + dy }]),
    { rows: hat, x: 9, y: 5 + dy - (lift ?? 0) },
    { rows: cane, x: 0, y: 24 },
    { rows: paw, x: 0, y: 34 },
    ...(lift === null ? [{ rows: paw, x: 33, y: 40 }] : [{ rows: hatArm(lift), x: 0, y: 0 }]),
  ]);
}

export const magnate = defineSprite({
  id: 'cat_magnate',
  group: 'gatos',
  size: [48, 48],
  legend: DECO,
  animations: {
    // Le brilla el monóculo, se levanta la galera (hola, billetes), la agita y se la vuelve a poner.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 480),
        hold(frame({ dy: 1 }), 380),
        hold(frame({ glint: true }), 160),
        hold(frame({}), 260),
        hold(frame({ lift: 0, dy: 1 }), 120),
        hold(frame({ lift: 3 }), 90),
        hold(frame({ lift: 5, shut: true }), 300),
        hold(frame({ lift: 4, shut: true }), 140),
        hold(frame({ lift: 5, shut: true }), 300),
        hold(frame({ lift: 2 }), 90),
        hold(frame({ lift: 0, dy: 1 }), 120),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) --------------------------------------------------------------------------
const iconRows = (() => {
  let h = litIcon({
    ch: 's',
    ramps: FUR.grey,
    top: 9,
    bottom: 22,
    ear: [
      [2, 5],
      [1.8, 13],
      [8, 10],
    ],
    inner: [
      [3, 7.6],
      [3, 11.6],
      [6, 10.2],
    ],
    tufts: [
      [
        [2, 14],
        [0, 19],
        [4, 21],
      ],
    ],
  });
  h = overlay(h, ['.CCCCCC.', 'CCCCCCqq', '.CCqqqq.'], 8, 18);
  h = overlay(h, ['kkkk', 'kkkk', 'lkyk', '.kk.'], 5, 12);
  h = overlay(h, ['kkkk', 'kkkk', 'lkyk', '.kk.'], 15, 12);
  h = overlay(h, ['.yyyy.', 'l....Y', 'l....Y', 'y....Y', '.YYYU.'], 14, 12);
  h = overlay(h, ['.pp.', 'K..K', '.KK.'], 10, 17);
  h = finish(h, { y0: 9, y1: 21 });
  const top = finish(
    art`
      ..................
      ....nbbbbbbbbB....
      ....nbbbbbbbbB....
      ....nbbbbbbbbB....
      ....nbbbbbbbbB....
      ....trrryYrrRv....
      ....nbbbbbbbbB....
      .nnbbbbbbbbbbbBBB.
      ..................
    `,
    { left: null, right: null },
  );
  return overlay(h, top, 3, 1);
})();

export const magnateIcon = defineSprite({
  id: 'cat_magnate_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
