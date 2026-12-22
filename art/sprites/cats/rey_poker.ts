/**
 * Rey del Póker (Legendario): persa plateado de melena enorme y ojos verdes, con una corona pesada de
 * puntas con forma de orejas, capa de terciopelo con cuello de armiño y un cetro rematado con una
 * ficha de póker que brilla. "Nunca ha perdido. Nadie se atreve a ganarle."
 */
import {
  art,
  blobStarts,
  compose,
  defineSprite,
  ellipse,
  halfShape,
  hold,
  outline,
  overlay,
  polygon,
  recolorMask,
  symmetric,
  type Rows,
} from '../dsl.ts';
import { rimLight, softOutline, volume, type Ramps } from '../volume.ts';

const LEGEND = {
  i: 'pastel_blue',
  m: 'rare_mythic',
  P: 'plum_3',
  v: 'velvet_0',
  K: 'line_warm',
  H: 'rare_uncommon',
  N: 'night_3',
} as const;

const FUR: Ramps = { q: ['w', 'q', 's', 'S'] };

// ---- Cabeza con melena (44×32) -------------------------------------------------------------------
const HALF = 21;
const HEAD_W = HALF * 2;
const HEAD_H = 32;

/** Mechones de la melena, de arriba hacia abajo: cada vez más largos. */
const MANE: readonly (readonly [number, number][])[] = [
  [
    [6, 11],
    [1.5, 15],
    [7, 17],
  ],
  [
    [5, 15],
    [0, 21],
    [7, 22],
  ],
  [
    [5, 20],
    [1, 27],
    [9, 26],
  ],
  [
    [8, 23],
    [5.5, 31],
    [14, 27],
  ],
  [
    [13, 25],
    [13, 31.8],
    [20, 27],
  ],
];

const headBase = (() => {
  let half = halfShape(
    HALF,
    blobStarts(HALF - 4, HEAD_H, 8, 27, 2.3, 2.6).map((s) => (s === null ? null : s + 4)),
    'q',
  );
  for (const tuft of MANE) half = overlay(half, polygon(HALF, HEAD_H, tuft, 'q'));
  half = overlay(
    half,
    polygon(
      HALF,
      HEAD_H,
      [
        [5.5, 2.5],
        [4, 13],
        [14, 9],
      ],
      'q',
    ),
  );
  half = overlay(half, ['qq', 'qq', 'qq'], 4, 11);
  let h = volume(symmetric(half), { cx: HALF - 1, cy: 18, rx: 22, ry: 16 }, FUR, undefined, {
    light: 0.94,
    base: 0.12,
    shade: -0.24,
  });
  // Hocico y frente más claros: la cara se despega de la melena sin parecer una careta.
  for (const [cy, rx, ry] of [
    [22.5, 8.5, 5],
    [12, 4, 4.5],
  ] as const)
    h = recolorMask(h, ellipse(HEAD_W, HEAD_H, HALF, cy, rx, ry, '#'), 0, 0, { q: 'w', s: 'q' });
  // Mechones marcados en la melena.
  h = overlay(h, ['s..', '.s.', '.ss'], 4, 17);
  h = overlay(h, ['s..', '.s.'], 6, 22);
  h = overlay(h, ['..S', '.S.', 'SS.'], HEAD_W - 7, 17);
  h = overlay(h, ['..S', '.S.'], HEAD_W - 8, 22);
  h = overlay(
    h,
    art`
      P...
      PP..
      pPP.
      ppP.
    `,
    6,
    6,
  );
  return overlay(
    h,
    art`
      ...P
      ..PP
      .PPp
      .Ppp
    `,
    HEAD_W - 10,
    6,
  );
})();

const eyeOpen = art`
  .kkkkkk.
  kkkkkkkk
  kwwkkggk
  kwwkkghk
  kGgkkhhk
  .kghhHk.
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
const muzzle = art`
  ..PppP..
  ...PP...
  K..KK..K
  .KK..KK.
`;

function head(shut: boolean): Rows {
  const eye = shut ? eyeShut : eyeOpen;
  let h = overlay(headBase, eye, 9, 14);
  h = overlay(h, eye, HEAD_W - 17, 14);
  h = overlay(h, muzzle, HALF - 4, 20);
  h = overlay(h, ['p.p', '.p.'], 9, 22);
  h = overlay(h, ['p.p', '.p.'], HEAD_W - 12, 22);
  h = outline(h);
  h = rimLight(h, { side: 'left', ch: 'i', lines: 'kK', y0: 10, y1: 28 });
  h = rimLight(h, { side: 'right', ch: 'p', lines: 'kK', y0: 4, y1: 28 });
  return softOutline(h, 'k', 'K');
}

// ---- Corona (26×15): las puntas de los costados son orejas de gato -----------------------------
const crown = art`
  ............kk............
  ...........kwlk...........
  ..k........kyYk........k..
  .klk......kkyYkk......kYk.
  .klyk....kttttrRk....kYYk.
  .klyyk..kltwtrrRYk..kyYUk.
  .klyyykklyytrrRyyYkkyyYUk.
  .kllyyyyyyyyRRyyyyyyyyYUk.
  .klhhyyyrryyyyyyrryyyhGUk.
  .klhgyyyrRyyllyyrRyyyggUk.
  .kyyyyyyyyyyyyyyyyyyyYYUk.
  .kUUUUUUUUUUUUUUUUUUUUUUk.
  .kCCbCCCbCCCbCCCbCCqbqqsk.
  ..kqCCCqCCCqCCCqCCqqqssk..
  ...kkkkkkkkkkkkkkkkkkkk...
`;

const SPARKLES: readonly Rows[] = [
  art`
    ..w..
    ..w..
    wwlww
    ..w..
    ..w..
  `,
  art`
    .....
    ..w..
    .wlw.
    ..w..
    .....
  `,
];

// ---- Capa (44×20) -----------------------------------------------------------------------------------
const cape = (() => {
  // prettier-ignore
  const starts = [null, 9, 7, 6, 5, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, null];
  let c = symmetric(halfShape(22, starts, 'r'));
  c = recolorMask(
    c,
    polygon(
      44,
      20,
      [
        [17, 0],
        [27, 0],
        [29, 20],
        [15, 20],
      ],
      '#',
    ),
    0,
    0,
    { r: 'q' },
  );
  c = c.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch === 'q') return x > 25 ? 'S' : x > 22 || y < 7 ? 's' : 'q';
        if (ch !== 'r') return ch;
        if (y >= 17) return y === 17 ? 'l' : x > 30 ? 'Y' : 'y';
        // Pliegues que se abren hacia abajo.
        const u = (x - 22) / (12 + y * 0.6);
        const t = (((u * 3.4) % 1) + 1) % 1;
        const fold = t < 0.14 ? 3 : t < 0.36 ? 1 : t < 0.6 ? 0 : t < 0.84 ? 1 : 2;
        return 'trRv'[Math.min(3, fold + (x > 32 ? 1 : 0))] ?? 'r';
      })
      .join(''),
  );
  // Filo dorado de la abertura.
  for (let y = 5; y < 19; y++) {
    c = overlay(c, ['y'], Math.round(17 - y * 0.1) - 1, y);
    c = overlay(c, ['Y'], Math.round(27 + y * 0.1), y);
  }
  c = outline(c);
  c = rimLight(c, { side: 'left', ch: 'm', lines: 'k', y0: 6, y1: 17 });
  return rimLight(c, { side: 'right', ch: 'm', lines: 'k', y0: 6, y1: 17 });
})();

/** Cuello de armiño: una tira de ondas esponjosas con motas negras. */
const collar = softOutline(
  outline(
    symmetric(art`
      ...................
      ....CCCC...........
      ..wCCCCCCC.........
      .wwCCbCCCCCCw......
      .wCCCbCCCCwCCCCCCCC
      .CCCCCCCCwwCCbCCCCC
      .qCCCCCCqwCCCbCCCCw
      ..qqCCqqqCCCCCCCCqw
      ...qqqq.qqCCCCCCqqq
      .........qqqCCqqq..
      ...........qqqq....
      ...................
    `),
  ),
  'k',
  'K',
);

const pendant = art`
  .kkkkk.
  klyyyYk
  kytwrYk
  kytrRYk
  .kyRYk.
  ..kkk..
`;

// ---- Cetro: ficha de póker con orejas ---------------------------------------------------------------
const chip = (turn: number): Rows => {
  const face =
    turn === 0
      ? art`
        ..k.......k..
        .kyk.....kYk.
        .klykkkkkyYk.
        .kkwttwttwkk.
        .kttyyyyyrrk.
        kwtyllyyYYrwk
        kttylttrRYrrk
        kttyytrRYYRrk
        kwtyyyrYYURwk
        .krrYYYYURRk.
        .kkwrrwRRwkk.
        ...kkkkkkk...
      `
      : art`
        ..k.......k..
        .klk.....kyk.
        .klykkkkkyYk.
        .kkttwttwtkk.
        .kwtyyyyyrwk.
        kttyllllYYrrk
        kwtyltwrRYrwk
        kttyltrRYYRrk
        kttyyyrYYURrk
        .kwrYYYYURwk.
        .kkrwrrwRRkk.
        ...kkkkkkk...
      `;
  return face;
};
const rod = Array.from({ length: 25 }, (_, y) =>
  y === 0 || y === 24 ? 'kkkk' : y % 7 === 5 ? 'kUUk' : 'klYk',
);

const paw = softOutline(
  outline(art`
    .........
    ..wqqqs..
    .wqqqqss.
    .qKqqKsS.
    ..qKqKs..
    .........
  `),
  'k',
  'K',
);

interface Pose {
  dy?: number;
  shut?: boolean;
  turn?: number;
  /** Destello: cuál y dónde. */
  spark?: readonly [size: number, x: number, y: number];
}

function frame({ dy = 0, shut = false, turn = 0, spark }: Pose): Rows {
  let f = compose(48, 48, [
    { rows: cape, x: 4, y: 28 },
    { rows: pendant, x: 23, y: 37 },
    { rows: collar, x: 7, y: 27 },
    { rows: head(shut), x: 5, y: 4 + dy },
    { rows: crown, x: 13, y: 0 + dy },
    { rows: rod, x: 5, y: 23 },
    { rows: chip(turn), x: 0, y: 14 },
    { rows: paw, x: 2, y: 36 },
  ]);
  if (spark) f = overlay(f, SPARKLES[spark[0]] ?? [], spark[1], spark[2]);
  return f;
}

export const reyPoker = defineSprite({
  id: 'cat_rey_poker',
  group: 'gatos',
  size: [48, 48],
  legend: LEGEND,
  allowOrphans: true,
  animations: {
    // Respira, la ficha del cetro gira y un destello salta de la corona a la ficha.
    idle: {
      fps: 4,
      loop: true,
      frames: [
        hold(frame({}), 420),
        hold(frame({ turn: 1 }), 300),
        hold(frame({ dy: 1 }), 300),
        hold(frame({ dy: 1, turn: 1 }), 300),
        hold(frame({ spark: [1, 23, 3] }), 90),
        hold(frame({ spark: [0, 23, 3] }), 130),
        hold(frame({ turn: 1, spark: [1, 23, 3] }), 90),
        hold(frame({ turn: 1, spark: [1, 0, 15] }), 90),
        hold(frame({ spark: [0, 0, 15] }), 130),
        hold(frame({ turn: 1 }), 320),
        hold(frame({ shut: true }), 140),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) ----------------------------------------------------------------
const iconRows = (() => {
  let half = halfShape(
    12,
    blobStarts(10, 24, 7, 21, 2.2, 2.6).map((s) => (s === null ? null : s + 2)),
    'q',
  );
  const tufts: readonly (readonly [number, number][])[] = [
    [
      [2.5, 3],
      [2.5, 10],
      [8, 8],
    ],
    [
      [4, 11],
      [0.8, 14],
      [4, 16],
    ],
    [
      [4, 15],
      [1, 20],
      [7, 20],
    ],
  ];
  for (const tuft of tufts) half = overlay(half, polygon(12, 24, tuft, 'q'));
  let h = volume(symmetric(half), { cx: 11.5, cy: 14, rx: 12, ry: 10 }, FUR, undefined, {
    light: 0.95,
    base: 0.08,
    shade: -0.25,
  });
  h = recolorMask(h, ellipse(24, 24, 12, 18, 4.6, 2.8, '#'), 0, 0, { q: 'w', s: 'q' });
  const eye = art`
    kkkk
    wkhk
    kghk
  `;
  h = overlay(h, eye, 5, 12);
  h = overlay(h, eye, 15, 12);
  h = overlay(h, ['.pp.', 'K..K', '.KK.'], 10, 16);
  h = outline(h);
  h = rimLight(h, { side: 'right', ch: 'p', lines: 'kK', y0: 8, y1: 20 });
  h = softOutline(h, 'k', 'K');
  const crownIcon = art`
    .k.....kk.....k.
    klk...kwtk...kYk
    klyk.kltrYk.kYYk
    klyykyytrYykyYUk
    klyyyyyyyyyyyYUk
    kyhyyryyyyryyhUk
    kUUUUUUUUUUUUUUk
    .kCCbCCCCbCCqqk.
    ..kkkkkkkkkkkk..
  `;
  return overlay(h, crownIcon, 4, 1);
})();

export const reyPokerIcon = defineSprite({
  id: 'cat_rey_poker_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: LEGEND,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
