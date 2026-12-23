/**
 * Tragamonedas (Épico): una máquina de terciopelo rojo con orejas. Los ojos son dos rodillos, la cola es la
 * palanca y la boca, la bandeja de monedas. Tira de la cola, giran los ojos y caen en 7-7. "Tira de su cola
 * para jugar."
 */
import {
  art,
  blank,
  compose,
  defineSprite,
  hold,
  mirror,
  outline,
  overlay,
  place,
  type Layer,
  type Rows,
} from '../dsl.ts';
import { DECO, finish, pawFront, poly, tube } from './deco.ts';

const SIZE = 48;

// ---- Gabinete (38×44) ---------------------------------------------------------------------------------------------------
const W = 36;
const H = 41;
/**
 * Terciopelo curvo: la luz cae a la izquierda y se apaga a la derecha. La sombra es angosta porque las
 * variantes dorada y holográfica dejan los tonos casi negros como están.
 */
const velvet = (x: number): string => (x < 7 ? 't' : x < 31 ? 'r' : 'R');

const EYE = { w: 13, h: 13, y: 9, left: 4, right: 19 } as const;

function cabinet(bulbs: number): Rows {
  const rows = Array.from({ length: H }, (_, y) => {
    let row = '';
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x + 0.5 - W / 2);
      // Techo en arco.
      const roof = Math.round(4 - Math.max(0, 1 - (dx / (W / 2)) ** 3) ** (1 / 3) * 4);
      if (y < roof) row += '.';
      else if (y < roof + 1) row += x < W / 2 ? 'l' : 'y';
      else if (y < roof + 4) {
        // Marquesina: una fila de foquitos; uno de cada tres está encendido y corre.
        const bulb = y === roof + 2 && x % 3 === 1;
        row += !bulb ? 'A' : (Math.floor(x / 3) + bulbs) % 3 === 0 ? 'w' : 'x';
      } else if (y < roof + 5) row += x < W / 2 ? 'y' : 'Y';
      else if (y === H - 6) row += x < 24 ? 'l' : 'y';
      else if (y > H - 6) row += x < 5 ? 'y' : x < 27 ? 'Y' : 'U';
      else row += velvet(x);
    }
    return row;
  });
  return rows;
}

// ---- Rodillos ----------------------------------------------------------------------------------------------------------------
const SYMBOLS: readonly Rows[] = [
  art`
    ttttttt
    trrrrrr
    .....rr
    ....rr.
    ...tr..
    ..trr..
    ..rrR..
    ..rrR..
  `,
  art`
    .pp.pp.
    pwpmmmm
    ppmmmmm
    pmmmmmm
    .mmmmP.
    ..mmP..
    ...P...
    .......
  `,
  art`
    .......
    .NNN..N
    NwNNNNT
    NkNNNTT
    NNNNNTT
    .TTT..T
    .......
    .......
  `,
  art`
    ...l...
    ..lyy..
    ..yyY..
    .lyyyY.
    .yyyYY.
    yyyyYYU
    UUUUUUU
    ...Y...
  `,
];
/** Con contorno de tinta: así los ojos se leen también en dorado y en holográfico. */
const INKED = SYMBOLS.map((s) => outline(place(s, 9, 10, 1, 1)));
const PITCH = 13;

/** Un rodillo que muestra el símbolo `at` (puede ser fraccionario: a mitad de camino). */
function reel(at: number): Rows {
  const w = EYE.w - 2;
  const h = EYE.h - 2;
  let r: Rows = Array.from({ length: h }, (_, y) =>
    (y < 1 || y > h - 2 ? 's' : y < 2 || y > h - 3 ? 'q' : 'C').repeat(w),
  );
  const base = Math.floor(at);
  for (const i of [base, base + 1]) {
    const symbol = INKED[((i % INKED.length) + INKED.length) % INKED.length] ?? [];
    r = overlay(r, symbol, 1, 1 + Math.round((at - i) * PITCH));
  }
  return r.map((row) => row.slice(0, -1) + (row.endsWith('C') ? 'q' : row.slice(-1)));
}
/** Párpado: una persiana de terciopelo. */
const lid = Array.from({ length: EYE.h - 2 }, (_, y) =>
  (y === EYE.h - 5 ? 'k' : y > EYE.h - 5 ? 'R' : y % 3 === 0 ? 't' : 'r').repeat(EYE.w - 2),
);

function eyeFrame(inside: Rows, lit: boolean): Rows {
  const { w, h } = EYE;
  const frame = Array.from({ length: h }, (_, y) => {
    let row = '';
    for (let x = 0; x < w; x++) {
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      row += !edge ? 'k' : lit ? ((x + y) % 2 ? 'l' : 'w') : x === 0 || y === 0 ? 'l' : 'Y';
    }
    return row;
  });
  return overlay(frame, inside, 1, 1);
}

// ---- Cara, bandeja y palanca ----------------------------------------------------------------------------------------------------
const snout = art`
  ...PppP...
  ....PP....
  ...k..k...
  ....kk....
`;
const whisker = art`
  CC...
  ..CCC
  .....
  CCCCC
`;
const tray = finish(
  art`
    ....................
    .yyyyyyyyyyyyYYYYYY.
    .ykkkkkkkkkkkkkkkkY.
    .yklykkkykkklykkykY.
    .ylyYylyYylyYylyYyY.
    .YYYYYYYYYYUUUUUUUU.
    ....................
  `,
  { left: null, right: null },
);
const earShape = poly(
  14,
  13,
  [
    [1.4, 0.5],
    [0.6, 12],
    [12.5, 7],
  ],
  'r',
);
const ear = finish(
  overlay(
    earShape.map((row, y) =>
      [...row].map((c, x) => (c === '.' ? c : x < 3 ? 't' : y > 9 ? 'R' : c)).join(''),
    ),
    art`
      P...
      pP..
      ppP.
      pppP
      ppp.
    `,
    3,
    4,
  ),
  { left: 'i', right: null, y0: 2, y1: 10 },
);
const rightEar = finish(
  overlay(
    mirror(earShape).map((row) =>
      [...row].map((c, x) => (c === '.' ? c : x > 10 ? 'R' : c)).join(''),
    ),
    mirror(art`
      P...
      pP..
      ppP.
      pppP
      ppp.
    `),
    7,
    4,
  ),
  { left: null, right: 'm', y0: 2, y1: 10 },
);
const paw = pawFront('t', 'R');

/** Cola-palanca. `pull` 0 = arriba, 1 = abajo del todo. */
function lever(pull: number): Rows {
  const y = 12 + pull * 19;
  const bend = Math.sin(pull * Math.PI) * 2;
  const t = tube(
    SIZE,
    SIZE,
    [
      [37, 34, 2],
      [41 + bend * 0.4, 32, 2],
      [42.6 + bend * 0.4, (32 + y) / 2, 1.7],
      [43 + bend * 0.4, y, 1.5],
    ],
    'r',
  ).map((row) => [...row].map((c, x) => (c !== '.' && x > 42 ? 'R' : c)).join(''));
  const ball = art`
    ..lly..
    .lwlyY.
    llyyyYY
    lyyyyYY
    yyyyYYU
    .YYYYU.
    ..YUU..
  `;
  return finish(overlay(t, ball, Math.round(39.4 + bend * 0.4), Math.round(y) - 6), {
    left: null,
    right: null,
  });
}

const coin = finish(
  art`
    .......
    ..lly..
    .lyYyY.
    .lyYyY.
    .lyYyY.
    ..yYY..
    .......
  `,
  { left: null, right: null },
);

interface Pose {
  /** Qué muestra cada ojo; `null` = párpado cerrado. */
  left?: number | null;
  right?: number | null;
  pull?: number;
  bulbs?: number;
  win?: boolean;
  dy?: number;
  coinAt?: readonly [x: number, y: number];
}

function frame({
  left = 0,
  right = 0,
  pull = 0,
  bulbs = 0,
  win = false,
  dy = 0,
  coinAt,
}: Pose): Rows {
  let c = cabinet(bulbs);
  c = overlay(c, eyeFrame(left === null ? lid : reel(left), win), EYE.left, EYE.y);
  c = overlay(c, eyeFrame(right === null ? lid : reel(right), win), EYE.right, EYE.y);
  c = overlay(c, snout, 13, 23);
  c = overlay(c, whisker, 3, 24);
  c = overlay(c, mirror(whisker), 28, 24);
  c = overlay(c, ['p.p', '.p.'], 8, 23);
  c = overlay(c, ['p.p', '.p.'], 25, 23);
  const cab = finish(overlay(blank(W + 2, H + 2), c, 1, 1), {
    left: 'i',
    right: 'm',
    y0: 9,
    y1: 36,
  });
  const layers: Layer[] = [
    { rows: lever(pull), x: 0, y: 0 },
    { rows: ear, x: 3, y: 0 + dy },
    { rows: rightEar, x: 23, y: 0 + dy },
    { rows: cab, x: 1, y: 5 + dy },
    { rows: tray, x: 10, y: 33 + dy },
    { rows: paw, x: 4, y: 42 },
    { rows: paw, x: 27, y: 42 },
  ];
  if (coinAt) layers.push({ rows: coin, x: coinAt[0], y: coinAt[1] });
  return compose(SIZE, SIZE, layers);
}

export const tragamonedas = defineSprite({
  id: 'cat_tragamonedas',
  group: 'gatos',
  size: [SIZE, SIZE],
  legend: DECO,
  animations: {
    // Baja la palanca, giran los dos ojos, frena el izquierdo, frena el derecho: 7-7 y cae una moneda.
    idle: {
      fps: 8,
      loop: true,
      frames: [
        hold(frame({}), 420),
        hold(frame({ dy: 1, bulbs: 1 }), 320),
        hold(frame({ pull: 0.5, bulbs: 2 }), 90),
        hold(frame({ pull: 1, dy: 1, left: 0.4, right: 0.3 }), 110),
        hold(frame({ pull: 0.6, left: 1.5, right: 1.2, bulbs: 1 }), 90),
        hold(frame({ pull: 0.1, left: 2.4, right: 2.6, bulbs: 2 }), 90),
        hold(frame({ left: 3.5, right: 3.3 }), 90),
        hold(frame({ left: 4, right: 1.6, bulbs: 1 }), 110),
        hold(frame({ left: 4, right: 2.7, bulbs: 2 }), 110),
        hold(frame({ left: 4, right: 4, win: true, dy: 1 }), 130),
        hold(frame({ win: true, bulbs: 1, coinAt: [17, 38] }), 140),
        hold(frame({ win: true, bulbs: 2, coinAt: [18, 41] }), 260),
        hold(frame({ left: null, right: null }), 150),
      ],
    },
  },
});

// ---- Ícono del Catdex (24×24) --------------------------------------------------------------------------
const iconRows = (() => {
  let c: Rows = Array.from({ length: 24 }, (_, y) => {
    let row = '';
    for (let x = 0; x < 24; x++) {
      const dx = Math.abs(x + 0.5 - 12);
      const roof = 9 - Math.sqrt(Math.max(0, 1 - (dx / 10.2) ** 2)) * 4;
      if (dx > 10 || y < roof || y > 22) row += '.';
      else if (y < roof + 1) row += x < 14 ? 'l' : 'y';
      else if (y < roof + 2) row += x % 3 === 0 ? 'w' : 'U';
      else if (y > 20) row += x < 5 ? 'l' : x < 17 ? 'y' : 'Y';
      else row += x < 4 ? 't' : x < 16 ? 'r' : x < 21 ? 'R' : 'v';
    }
    return row;
  });
  const reelIcon = art`
    lllllllY
    lCCCCCqY
    lCtttrqY
    lCCCtrqY
    lCCtrCqY
    lCCtrCqY
    lYYYYYYY
  `;
  c = overlay(c, reelIcon, 3, 9);
  c = overlay(c, reelIcon, 13, 9);
  c = overlay(c, ['.pp.', 'k..k', '.kk.'], 10, 17);
  const small = poly(
    8,
    9,
    [
      [0.8, 0],
      [0.4, 8],
      [7.6, 5],
    ],
    'r',
  );
  const ears = overlay(overlay(blank(24, 24), small, 2, 1), mirror(small), 14, 1);
  return finish(
    overlay(overlay(overlay(ears, ['P.', 'pP', 'pp'], 4, 4), ['.P', 'Pp', 'pp'], 18, 4), c),
    { left: 'i', right: 'm', y0: 3, y1: 21 },
  );
})();

export const tragamonedasIcon = defineSprite({
  id: 'cat_tragamonedas_icon',
  group: 'íconos del Catdex',
  size: [24, 24],
  legend: DECO,
  silhouette: true,
  animations: { default: { fps: 1, loop: false, frames: [iconRows] } },
});
