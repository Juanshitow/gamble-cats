/**
 * Mesas del casino (Hito 8, docs/GDD.md §8):
 *
 * - `sym_<id>`: los 6 símbolos a 32×32 (pescado, ovillo, huella, campana, 7 y Mamá). Los usan el
 *   Rasca y Gana y los rodillos. Cada uno con su color, para reconocerlo de un vistazo.
 * - `scratch_foil` y `scratch_coin`: la lámina plateada de una casilla y la moneda con que se raspa.
 * - `table_<id>`: el puesto de cada mesa en el escenario (44×84). Tapa una tragamonedas del fondo.
 *   `open`: abierto, con las luces corriendo · `closed`: esperando, con la persiana baja.
 */
import {
  STD_LEGEND,
  art,
  blank,
  defineSprite,
  ellipse,
  mirror,
  outline,
  overlay,
  polygon,
  shade,
  stroke,
  type Legend,
  type Rows,
  type SpriteDef,
} from './dsl.ts';

const SYM = 32;
const GROUP = 'casino';

const LEGEND: Legend = {
  ...STD_LEGEND,
  a: 'pastel_blue',
  A: 'rare_special',
  v: 'pastel_lilac',
  V: 'rare_epic',
  m: 'rare_mythic',
  n: 'rare_uncommon',
};

type Pts = [number, number][];
const oval = (cx: number, cy: number, rx: number, ry: number, ch: string): Rows =>
  ellipse(SYM, SYM, cx, cy, rx, ry, ch);
const poly = (points: Pts, ch: string): Rows => polygon(SYM, SYM, points, ch);
const line = (points: Pts, r: number, ch: string): Rows => stroke(SYM, SYM, points, r, ch);
const layers = (...list: Rows[]): Rows => list.reduce((a, b) => overlay(a, b));

/** Solo pinta `patch` donde la base ya tiene el color `on` (para detalles que no se salen). */
function inside(base: Rows, patch: Rows, on: string): Rows {
  return overlay(
    base,
    patch.map((row, y) =>
      [...row].map((ch, x) => (on.includes(base[y]?.[x] ?? '.') ? ch : '.')).join(''),
    ),
  );
}

/** Pescado celeste con panza blanca, mirando a la izquierda. */
const fish = (() => {
  const tail = layers(
    poly(
      [
        [21, 16],
        [30, 7],
        [28, 16],
        [30, 25],
      ],
      'A',
    ),
    poly(
      [
        [14, 8],
        [18, 3],
        [22, 10],
      ],
      'A',
    ),
    poly(
      [
        [14, 23],
        [19, 28],
        [20, 21],
      ],
      'A',
    ),
  );
  let s = layers(tail, oval(13.5, 16, 11.5, 8, 'a'));
  s = inside(s, oval(12, 22, 11, 5, 'w'), 'a');
  s = shade(s, { side: 'top', depth: 1, from: 'a', to: 'w' });
  s = inside(
    s,
    line(
      [
        [17, 12],
        [19, 16],
        [17, 20],
      ],
      0.7,
      'A',
    ),
    'aw',
  );
  s = inside(
    s,
    line(
      [
        [11, 10],
        [12.5, 16],
        [11, 21],
      ],
      0.6,
      'A',
    ),
    'aw',
  );
  s = overlay(
    s,
    art`
    wkk
    kkk
    kkk
  `,
    6,
    12,
  );
  s = overlay(
    s,
    art`
    k..
    .kk
  `,
    2,
    18,
  );
  return outline(s);
})();

/** Ovillo rosa con sus vueltas de lana y la hebra suelta. */
const yarn = (() => {
  const thread = line(
    [
      [22, 25],
      [26, 28],
      [30, 26],
    ],
    1.1,
    'm',
  );
  let ball = oval(15, 15, 12.5, 12.5, 'm');
  // Dos grupos de vueltas que se cruzan: claras arriba, oscuras abajo.
  for (const d of [0, 4, 8]) {
    ball = inside(
      ball,
      line(
        [
          [2, 15 - d],
          [9, 12 - d],
          [19 - d, 2],
        ],
        0.6,
        'p',
      ),
      'm',
    );
    ball = inside(
      ball,
      line(
        [
          [9 + d, 28],
          [15 + d, 19 + d / 2],
          [28, 12 + d],
        ],
        0.6,
        'r',
      ),
      'm',
    );
  }
  ball = shade(ball, { side: 'bottom', depth: 1, from: 'm', to: 'r' });
  ball = shade(ball, { side: 'right', depth: 1, from: 'm', to: 'r' });
  ball = overlay(
    ball,
    art`
    .ww
    w..
  `,
    7,
    6,
  );
  return outline(layers(thread, ball));
})();

/** Huella violeta: almohadilla y cuatro dedos. */
const paw = (() => {
  const half = layers(oval(6, 14, 3.4, 4.6, 'v'), oval(12, 8, 3.4, 5, 'v'));
  let s = layers(
    half,
    mirror(half),
    oval(16, 22, 8.5, 6.6, 'v'),
    oval(10.5, 25, 3.5, 3.5, 'v'),
    oval(21.5, 25, 3.5, 3.5, 'v'),
  );
  s = shade(s, { side: 'bottom', depth: 2, from: 'v', to: 'V' });
  s = shade(s, { side: 'right', depth: 1, from: 'v', to: 'V' });
  for (const [x, y] of [
    [4, 11],
    [10, 5],
    [18, 5],
    [24, 11],
    [11, 18],
  ] as const)
    s = overlay(s, art`ww`, x, y);
  return outline(s);
})();

/** Campana dorada con su badajo. */
const bell = (() => {
  let s = layers(
    oval(16, 4.5, 2.6, 2.6, 'y'),
    oval(16, 27, 3, 3, 'Y'),
    oval(16, 12.5, 8, 8.5, 'y'),
    poly(
      [
        [8, 12],
        [24, 12],
        [26, 21],
        [29, 25],
        [3, 25],
        [6, 21],
      ],
      'y',
    ),
  );
  s = shade(s, { side: 'right', depth: 3, from: 'y', to: 'Y' });
  s = shade(s, { side: 'right', depth: 1, from: 'Y', to: 'U' });
  s = inside(
    s,
    poly(
      [
        [0, 22],
        [32, 22],
        [32, 23],
        [0, 23],
      ],
      'U',
    ),
    'yY',
  );
  s = overlay(
    s,
    art`
    .ll
    ll.
    ll.
    ll.
    ll.
    l..
    l..
  `,
    10,
    8,
  );
  s = overlay(s, art`llll`, 6, 23);
  return outline(s);
})();

/** El 7 de la suerte: rojo con canto dorado. */
const seven = (() => {
  const shape = (grow: number, ch: string): Rows =>
    line(
      [
        [7, 8],
        [24, 8],
        [20, 14],
        [16, 20],
        [14.5, 25],
      ],
      3 + grow,
      ch,
    );
  let s = layers(shape(1.8, 'y'), shape(0, 't'));
  s = shade(s, { side: 'bottom', depth: 1, from: 'y', to: 'Y' });
  s = shade(s, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  s = shade(s, { side: 'top', depth: 1, from: 'y', to: 'l' });
  s = inside(
    s,
    line(
      [
        [7, 10.5],
        [22, 10.5],
      ],
      0.6,
      'r',
    ),
    't',
  );
  s = inside(
    s,
    line(
      [
        [6, 6.5],
        [20, 6.5],
      ],
      0.6,
      'w',
    ),
    't',
  );
  return outline(s);
})();

/** La cara de Mamá (tricolor, con su moño rojo): el premio mayor. */
const mom = (() => {
  const ear = poly(
    [
      [3, 14],
      [5, 2],
      [14, 8],
    ],
    'o',
  );
  const earR = mirror(
    poly(
      [
        [3, 14],
        [5, 2],
        [14, 8],
      ],
      'b',
    ),
  );
  let s = layers(ear, earR, oval(16, 16, 13.5, 10.5, 'c'));
  s = inside(s, oval(7, 8, 8, 6, 'o'), 'c');
  s = inside(s, oval(26, 8, 7, 5.5, 'b'), 'c');
  s = shade(s, { side: 'bottom', depth: 1, from: 'c', to: 'o' });
  s = overlay(
    s,
    art`
    .p.
    ppp
  `,
    6,
    5,
  );
  s = overlay(
    s,
    art`
    .p.
    ppp
  `,
    23,
    5,
  );
  const eye = art`
    .kkk.
    kwwkk
    kwkkk
    kkkkk
    .kkk.
  `;
  s = overlay(s, eye, 7, 13);
  s = overlay(s, eye, 20, 13);
  s = overlay(
    s,
    art`
    .pp.
    k..k
    .kk.
  `,
    14,
    18,
  );
  s = overlay(s, art`pp`, 5, 19);
  s = overlay(s, art`pp`, 25, 19);
  const bow = layers(
    poly(
      [
        [6, 24],
        [16, 27],
        [6, 31],
      ],
      't',
    ),
    poly(
      [
        [26, 24],
        [16, 27],
        [26, 31],
      ],
      'r',
    ),
  );
  s = overlay(
    s,
    outline(
      overlay(
        bow,
        art`
    yy
    yY
  `,
        15,
        26,
      ),
    ),
  );
  return outline(s);
})();

// ---- Lámina y moneda de raspar -------------------------------------------------------------------
const FOIL = 40;
/** Lámina plateada: brillo en diagonal, borde hundido y una huellita estampada. */
const foil: Rows = (() => {
  const rows = Array.from({ length: FOIL }, (_, y) =>
    Array.from({ length: FOIL }, (_, x) => {
      if (x === 0 || y === 0) return 'w';
      if (x === FOIL - 1 || y === FOIL - 1) return 'S';
      const d = (x + y + 18) % 40;
      if (d < 3) return 'w';
      if (d === 5) return 'w';
      return (x + y * 2) % 4 === 0 && y % 2 === 0 ? 's' : 'q';
    }).join(''),
  );
  const stamp = art`
    ...ss..ss...
    ..ssss.sss..
    ..ssss.sss..
    ss.ss..ss.ss
    sss......sss
    sss.ssss.sss
    ...ssssss...
    ..ssssssss..
    ..ssssssss..
    ...ss..ss...
  `;
  return overlay(rows, stamp, 14, 15);
})();

const COIN = 18;
const coin = (() => {
  let c = ellipse(COIN, COIN, 9, 9, 7.6, 7.6, 'y');
  c = shade(c, { side: 'right', depth: 2, from: 'y', to: 'Y' });
  c = shade(c, { side: 'bottom', depth: 1, from: 'y', to: 'Y' });
  c = shade(c, { side: 'top', depth: 1, from: 'y', to: 'l' });
  c = overlay(
    c,
    art`
    .U.U.
    U.U.U
    .UUU.
    UUUUU
    .U.U.
  `,
    6,
    6,
  );
  return outline(c);
})();

// ---- Puestos del escenario -----------------------------------------------------------------------
const STAND = { w: 44, h: 84 } as const;
const rect = (w: number, h: number, ch: string): Rows =>
  Array.from({ length: h }, () => ch.repeat(w));

/** Boleto chiquito colgado en la vidriera (color de la banda y zona plateada). */
const ticket = (ch: string): Rows => [`${ch.repeat(6)}`, 'CCCCCC', 'CsqsqC', 'CqsqsC', 'CCCCCC'];

/** El mostrador de abajo, con un boleto grande pintado: es igual abierto o cerrado. */
function standBase(): Rows {
  let s = blank(STAND.w, STAND.h);
  // Postes y frente.
  s = overlay(s, rect(40, 64, 'k'), 2, 20);
  s = overlay(s, rect(38, 26, 'r'), 3, 54);
  s = overlay(s, rect(2, 26, 't'), 3, 54);
  s = overlay(s, rect(3, 26, 'R'), 38, 54);
  // Tabla del mostrador, que sobresale.
  s = overlay(s, rect(44, 6, 'k'), 0, 50);
  s = overlay(s, rect(42, 1, 'l'), 1, 51);
  s = overlay(s, rect(42, 2, 'y'), 1, 52);
  s = overlay(s, rect(42, 1, 'Y'), 1, 54);
  // Boleto pintado en el frente.
  s = overlay(s, rect(26, 18, 'k'), 9, 59);
  s = overlay(s, rect(24, 16, 'C'), 10, 60);
  s = overlay(s, rect(24, 4, 'y'), 10, 60);
  s = overlay(s, rect(24, 1, 'l'), 10, 60);
  for (let i = 0; i < 3; i++)
    s = overlay(s, i < 2 ? rect(6, 8, 'q') : rect(6, 8, 'l'), 11 + i * 8, 66);
  for (let i = 0; i < 2; i++)
    s = overlay(
      s,
      art`
    w.....
    .w....
    ..w...
    ...s..
    ....s.
  `,
      11 + i * 8,
      67,
    );
  s = overlay(
    s,
    art`
    tttt
    ...t
    ..t.
    ..t.
    .t..
    .t..
  `,
    28,
    67,
  );
  // Zócalo dorado.
  s = overlay(s, rect(40, 4, 'Y'), 2, 80);
  s = overlay(s, rect(40, 1, 'y'), 2, 80);
  s = overlay(s, rect(40, 1, 'k'), 2, 83);
  return s;
}

/** Cartel de arriba con tres huellas y bombitas alrededor; `phase` alterna cuáles están prendidas. */
function standSign(s: Rows, phase: 0 | 1 | null): Rows {
  s = overlay(s, rect(40, 18, 'k'), 2, 0);
  s = overlay(s, rect(38, 16, 'Y'), 3, 1);
  s = overlay(s, rect(38, 1, 'y'), 3, 1);
  s = overlay(s, rect(32, 10, '1'), 6, 4);
  const bulb = (i: number): string => (phase === null ? 'U' : i % 2 === phase ? 'w' : 'x');
  for (let i = 0; i < 10; i++) {
    s = overlay(s, [bulb(i)], 5 + i * 4 - (i === 9 ? 2 : 0), 2);
    s = overlay(s, [bulb(i + 1)], 5 + i * 4 - (i === 9 ? 2 : 0), 15);
  }
  const on = phase === null ? '3' : 'm';
  const print = ['..#.#..', '#.#.#.#', '#.....#', '..###..', '.#####.', '.##.##.'].map((row) =>
    row.replaceAll('#', on),
  );
  for (let i = 0; i < 3; i++) s = overlay(s, print, 8 + i * 10, 6);
  return s;
}

/** Toldo a rayas rojas y crema con festones. */
function standAwning(s: Rows): Rows {
  for (let i = 0; i < 11; i++) {
    const light = i % 2 === 1;
    const x = i * 4;
    s = overlay(s, rect(4, 8, light ? 'C' : 't'), x, 18);
    s = overlay(s, rect(4, 2, light ? 'c' : 'r'), x, 24);
    s = overlay(s, [light ? '.CC.' : '.tt.'], x, 26);
    s = overlay(s, ['.kk.'], x, 27);
  }
  s = overlay(s, rect(44, 1, 'k'), 0, 18);
  return s;
}

function standOpen(phase: 0 | 1): Rows {
  let s = standBase();
  // Vidriera iluminada, con tiras de boletos colgando.
  s = overlay(s, rect(38, 24, '2'), 3, 26);
  s = overlay(s, rect(38, 7, '3'), 3, 43);
  for (const [i, ch] of ['m', 'A', 'n', 'x'].entries()) {
    const x = 6 + i * 9;
    s = overlay(s, ticket(ch), x, 28);
    s = overlay(s, ticket(ch), x, 34);
    if (i % 2 === phase % 2) s = overlay(s, ['w'], x + 1, 28);
  }
  // Frasco de monedas sobre el mostrador.
  s = overlay(
    s,
    art`
    .kkkk.
    kqwqqk
    kyyyyk
    klyyYk
    kkkkkk
  `,
    33,
    45,
  );
  return standSign(standAwning(s), phase);
}

function standClosed(): Rows {
  let s = standBase();
  // Persiana baja.
  for (let y = 26; y < 50; y++)
    s = overlay(s, rect(38, 1, (y - 26) % 4 === 3 ? 'k' : (y - 26) % 4 === 0 ? 's' : 'S'), 3, y);
  s = overlay(s, rect(8, 2, 'k'), 18, 47);
  return standSign(standAwning(s), null);
}

function sprite(id: string, size: [number, number], rows: Rows): SpriteDef {
  return defineSprite({
    id,
    group: GROUP,
    size,
    legend: LEGEND,
    allowOrphans: true,
    animations: { default: { fps: 1, loop: false, frames: [rows] } },
  });
}

export const CASINO_SPRITES: readonly SpriteDef[] = [
  sprite('sym_fish', [SYM, SYM], fish),
  sprite('sym_yarn', [SYM, SYM], yarn),
  sprite('sym_paw', [SYM, SYM], paw),
  sprite('sym_bell', [SYM, SYM], bell),
  sprite('sym_seven', [SYM, SYM], seven),
  sprite('sym_mom', [SYM, SYM], mom),
  sprite('scratch_foil', [FOIL, FOIL], foil),
  sprite('scratch_coin', [COIN, COIN], coin),
  defineSprite({
    id: 'table_scratch',
    group: GROUP,
    size: [STAND.w, STAND.h],
    legend: LEGEND,
    allowOrphans: true,
    animations: {
      open: { fps: 3, loop: true, frames: [standOpen(0), standOpen(1)] },
      closed: { fps: 1, loop: false, frames: [standClosed()] },
    },
  }),
];
