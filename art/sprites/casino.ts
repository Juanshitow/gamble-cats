/**
 * Mesas del casino (Hito 8, docs/GDD.md §8):
 *
 * - `sym_<id>`: los 6 símbolos a 32×32 (pescado, ovillo, huella, campana, 7 y Mamá). Los usan el
 *   Rasca y Gana y los rodillos. Cada uno con su color, para reconocerlo de un vistazo. `blur`: el
 *   mismo, borroso, para cuando el rodillo gira rápido.
 * - `scratch_foil` y `scratch_coin`: la lámina plateada de una casilla y la moneda con que se raspa.
 *
 * Los muebles de cada mesa están en stations.ts.
 */
import { litHead, pair, PATCH_CREAM, patch } from './cats/deco.ts';
import {
  art,
  defineSprite,
  ellipse,
  mirror,
  outline,
  overlay,
  polygon,
  recolor,
  shade,
  stroke,
  type Rows,
  type SpriteDef,
} from './dsl.ts';
import { catMark, finishIcon, MATERIAL, OBJ } from './objectKit.ts';
import { volume, type Ramps } from './volume.ts';

const SYM = 32;
const GROUP = 'casino';

/** Luz · base · sombra · fondo de cada símbolo: la sombra se va hacia otro tono, no hacia el negro. */
const RAMPS: Ramps = {
  ...MATERIAL.gold,
  i: ['w', 'i', 'N', 'T'],
  m: ['p', 'm', 'P', 'Z'],
  L: ['w', 'L', 'E', 'Z'],
};

type Pts = [number, number][];
const oval = (cx: number, cy: number, rx: number, ry: number, ch: string): Rows =>
  ellipse(SYM, SYM, cx, cy, rx, ry, ch);
const poly = (points: Pts, ch: string): Rows => polygon(SYM, SYM, points, ch);
const line = (points: Pts, r: number, ch: string): Rows => stroke(SYM, SYM, points, r, ch);
const layers = (...list: Rows[]): Rows => list.reduce((a, b) => overlay(a, b));
/** Una pelota con volumen. */
const ball = (cx: number, cy: number, rx: number, ry: number, ch: string): Rows =>
  volume(oval(cx, cy, rx, ry, ch), { cx, cy, rx, ry }, RAMPS);

/** Solo pinta `patch` donde la base ya tiene alguno de los colores `on` (detalles que no se salen). */
function inside(base: Rows, detail: Rows, on: string): Rows {
  return overlay(
    base,
    detail.map((row, y) =>
      [...row].map((ch, x) => (on.includes(base[y]?.[x] ?? '.') ? ch : '.')).join(''),
    ),
  );
}

/** Pescado celeste mirando a la izquierda: escamas, aletas con rayos y ojo grande. */
const fish = (() => {
  let fins = layers(
    poly(
      [
        [20, 16],
        [30, 6],
        [28, 16],
        [30, 26],
      ],
      'N',
    ),
    poly(
      [
        [9, 10],
        [17, 2],
        [22, 11],
      ],
      'N',
    ),
    poly(
      [
        [12, 23],
        [19, 29],
        [20, 21],
      ],
      'N',
    ),
  );
  // Rayos de las aletas, como los de un abanico.
  const rays: Pts[] = [
    [
      [22, 16],
      [30, 11],
    ],
    [
      [22, 16],
      [30, 21],
    ],
    [
      [14, 11],
      [18, 5],
    ],
    [
      [18, 11],
      [20, 7],
    ],
    [
      [16, 22],
      [18, 27],
    ],
  ];
  for (const ray of rays) fins = inside(fins, line(ray, 0.5, 'T'), 'N');
  let body = ball(13.5, 16, 11.5, 8.5, 'i');
  // Escamas: arquitos que siguen la curva del cuerpo.
  for (const [x, y] of [
    [16, 11],
    [20, 14],
    [16, 16],
    [20, 19],
    [16, 21],
  ] as const)
    body = inside(
      body,
      overlay(
        body,
        art`
          .#
          #.
          #.
          .#
        `.map((r) => r.replaceAll('#', 'T')),
        x,
        y - 2,
      ),
      'iN',
    );
  body = inside(
    body,
    line(
      [
        [11.5, 9],
        [13.5, 16],
        [11.5, 23],
      ],
      0.6,
      'T',
    ),
    'wiNT',
  );
  let s = finishIcon(layers(fins, body));
  s = overlay(
    s,
    art`
      .kk.
      kwwk
      kwkk
      kkkk
      .kk.
    `,
    5,
    12,
  );
  return overlay(
    s,
    art`
      k..
      .kk
    `,
    4,
    19,
  );
})();

/** Ovillo rosa: dos manojos de lana que se cruzan y la hebra suelta. */
const yarn = (() => {
  const [cx, cy, r] = [15, 15, 12.6];
  const wool = ball(cx, cy, r, r, 'm').map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch === '.') return ch;
        // Cada manojo son aros alrededor de un punto lejano; el de adelante tapa al otro.
        const front = Math.hypot(x - 33, y - 24);
        const back = Math.hypot(x - 2, y - 31);
        const d = front < 21.5 ? front : back;
        const seam = Math.abs(front - 21.5) < 0.6;
        if (!seam && Math.floor(d) % 4 !== 0) return ch;
        return { p: 'm', m: 'P', P: 'Z', Z: 'J' }[ch] ?? ch;
      })
      .join(''),
  );
  const thread = line(
    [
      [20, 26],
      [24, 28.5],
      [27, 26.5],
      [30, 28],
    ],
    1.1,
    'm',
  );
  const s = finishIcon(
    layers(shade(thread, { side: 'bottom', depth: 1, from: 'm', to: 'P' }), wool),
  );
  return overlay(
    s,
    art`
      .ww
      w..
    `,
    8,
    6,
  );
})();

/** Huella violeta: una almohadilla de tres lóbulos y cuatro deditos, todos redondos. */
const paw = (() => {
  const pad = volume(
    layers(oval(16, 21.5, 7.5, 6, 'L'), oval(10.5, 25, 4, 3.8, 'L'), oval(21.5, 25, 4, 3.8, 'L')),
    { cx: 16, cy: 22.5, rx: 11, ry: 8 },
    RAMPS,
  );
  const parts = [
    ball(5, 14, 3.4, 4.6, 'L'),
    ball(11.5, 7.5, 3.5, 5, 'L'),
    ball(20.5, 7.5, 3.5, 5, 'L'),
    ball(27, 14, 3.4, 4.6, 'L'),
    pad,
  ];
  return layers(...parts.map((p) => finishIcon(p)));
})();

/** Campana dorada con una cabeza de gato grabada, su canto y el badajo. */
const bell = (() => {
  let s = volume(
    layers(
      oval(16, 14.5, 8, 8.5, 'y'),
      poly(
        [
          [8, 12],
          [24, 12],
          [26, 20],
          [29, 25],
          [3, 25],
          [6, 20],
        ],
        'y',
      ),
    ),
    { cx: 15, cy: 15, rx: 13, ry: 15 },
    RAMPS,
  );
  // El canto: un surco oscuro y el borde que sobresale.
  s = inside(
    s,
    line(
      [
        [2, 21.5],
        [30, 21.5],
      ],
      0.5,
      'U',
    ),
    'lyYU',
  );
  s = overlay(s, ['.lllllllyyyyyyyyyyyYYYYYU.'], 3, 23);
  const cat = art`
    #.......#
    ##.....##
    #########
    ##.###.##
    #########
    .#######.
    ..#####..
  `;
  s = overlay(s, recolor(cat, { '#': 'U' }), 11, 11);
  s = overlay(s, recolor(cat, { '#': 'Y' }), 12, 12);
  return layers(
    finishIcon(ball(16, 27, 3.2, 3, 'y')),
    finishIcon(layers(ball(16, 4.5, 2.6, 2.6, 'y'), s)),
  );
})();

/** El 7 de la suerte: esmalte rojo, canto de oro y dos orejas de gato en la barra de arriba. */
const seven = (() => {
  const shape = (grow: number, ch: string): Rows =>
    line(
      [
        [7.5, 10],
        [24, 10],
        [20, 16],
        [16.5, 21],
        [15, 26],
      ],
      2.8 + grow,
      ch,
    );
  const ear = (ch: string, k: number): Rows =>
    poly(
      [
        [3.5 + k, 11],
        [4.5 + k, 1.5 + k * 2],
        [12 - k * 1.5, 7.5],
      ],
      ch,
    );
  const earR = (ch: string, k: number): Rows => mirror(ear(ch, k));
  let gold = layers(ear('y', 0), earR('y', 0), shape(1.9, 'y'));
  gold = shade(gold, { side: 'bottom', depth: 1, from: 'y', to: 'U' });
  gold = shade(gold, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  gold = shade(gold, { side: 'top', depth: 1, from: 'y', to: 'l' });
  let red = layers(ear('t', 1), earR('t', 1), shape(0, 't'));
  red = shade(red, { side: 'bottom', depth: 2, from: 't', to: 'r' });
  red = shade(red, { side: 'right', depth: 1, from: 't', to: 'r' });
  red = shade(red, { side: 'bottom', depth: 1, from: 'r', to: 'R' });
  let s = finishIcon(layers(gold, red));
  s = inside(
    s,
    line(
      [
        [7, 8.5],
        [19, 8.5],
      ],
      0.5,
      'p',
    ),
    't',
  );
  return overlay(s, art`ww`, 7, 8);
})();

/** Moño rojo con nudo dorado (22×9). */
const BOW = outline(art`
  ......................
  .ttr..............rrR.
  .tttrr..........rrrrR.
  .tttrrrr.lyY.rrrrrrRR.
  .ttrrrRRryYYrRRrrrrRv.
  .tttrrrr.YYU.rrrrrrRv.
  .trrrr..........rrRRv.
  .rrR..............Rvv.
  ......................
`);

/** La cara de Mamá, igual a la de la pantalla principal: tricolor, ojos dorados y su moño. */
const mom = (() => {
  let s = litHead({
    ch: 'c',
    ramps: { c: ['C', 'c', 'd', 'D'] },
    half: 16,
    h: SYM,
    inset: 1,
    top: 7,
    bottom: 25,
    ear: [
      [2, 15],
      [4, 1.5],
      [14, 9],
    ],
    inner: [
      [4.5, 11],
      [5.5, 5],
      [10, 9],
    ],
  });
  s = patch(
    s,
    layers(
      oval(6, 6, 8.5, 7.5, '#'),
      poly(
        [
          [1, 1],
          [14, 6],
          [2, 16],
        ],
        '#',
      ),
    ),
    PATCH_CREAM.orange,
  );
  s = patch(s, oval(27, 4, 8.5, 7, '#'), PATCH_CREAM.black);
  s = overlay(
    s,
    art`
      OOO
      ...
      .OO
    `,
    10,
    8,
  );
  s = finishIcon(s, { left: 'i', right: 'p', y0: 9, y1: 24 });
  s = pair(
    s,
    art`
      .kkkk.
      kwwkkk
      kwwkkk
      kwkkkk
      kkkkkk
      kYyywk
      .kkkk.
    `,
    6,
    11,
  );
  s = pair(s, art`pp`, 4, 19);
  s = overlay(
    s,
    art`
      .pp.
      K..K
      .KK.
    `,
    14,
    18,
  );
  return overlay(s, BOW, 5, 22);
})();

// ---- Lámina y moneda de raspar -------------------------------------------------------------------
const FOIL = 40;
/** Cabeza de gato para estampar en la lámina (17×14). */
const STAMP = art`
  .#.............#.
  .##...........##.
  .####.......####.
  .#####.....#####.
  .###############.
  #################
  #################
  ####..#####..####
  ####..#####..####
  #################
  .######...######.
  .#######.#######.
  ..#############..
  ....#########....
`;
/** Lámina plateada: abanicos en las esquinas, brillo en diagonal y un gato estampado en relieve. */
const foil: Rows = (() => {
  const [sx, sy] = [12, 13];
  const on = (x: number, y: number): boolean => STAMP[y - sy]?.[x - sx] === '#';
  const last = FOIL - 1;
  return Array.from({ length: FOIL }, (_, y) =>
    Array.from({ length: FOIL }, (_, x) => {
      if (x === 0 || y === 0) return 'w';
      if (x === last || y === last) return 'S';
      if (on(x, y)) return 's';
      // Relieve: sombra arriba-izquierda y luz abajo-derecha del dibujo hundido.
      if (on(x + 1, y + 1) && !on(x, y)) return 'S';
      if (on(x - 1, y - 1) && !on(x, y)) return 'w';
      const d = (x + y + 18) % 40;
      if (d < 3 || d === 5) return 'w';
      const corner = Math.hypot(Math.min(x, last - x), Math.min(y, last - y));
      if (Math.round(corner) === 11 || Math.round(corner) === 7) return 's';
      if (x === 1 || y === 1) return 'q';
      if (x === last - 1 || y === last - 1) return 's';
      return 'q';
    }).join(''),
  );
})();

const COIN = 18;
const coin = (() => {
  const disc = (r: number, ch: string): Rows => ellipse(COIN, COIN, 9, 9, r, r, ch);
  let c = volume(disc(7.6, 'y'), { cx: 9, cy: 9, rx: 7.6, ry: 7.6 }, RAMPS);
  // Un surco alrededor y la cabeza de gato grabada.
  const ring = disc(5.8, 'U').map((row, y) =>
    [...row].map((ch, x) => (disc(4.9, 'U')[y]?.[x] === 'U' ? '.' : ch)).join(''),
  );
  c = overlay(
    c,
    ring.map((row) => row.replaceAll('U', 'Y')),
  );
  return finishIcon(overlay(c, catMark(6, 'A'), 6, 7));
})();

/** Un símbolo girando rápido: se desdobla hacia arriba y hacia abajo, línea por medio. */
function smear(rows: Rows): Rows {
  return rows.map((_, y) => {
    const ghost = rows[y + (y % 2 === 0 ? -5 : 5)];
    return ghost ?? '.'.repeat(SYM);
  });
}

function symbol(id: string, rows: Rows): SpriteDef {
  const base = sprite(id, [SYM, SYM], rows);
  const blur = { fps: 1, loop: false, frames: [smear(rows)] };
  return { ...base, animations: { ...base.animations, blur } };
}

function sprite(id: string, size: [number, number], rows: Rows): SpriteDef {
  return defineSprite({
    id,
    group: GROUP,
    size,
    legend: OBJ,
    allowOrphans: true,
    animations: { default: { fps: 1, loop: false, frames: [rows] } },
  });
}

export const CASINO_SPRITES: readonly SpriteDef[] = [
  symbol('sym_fish', fish),
  symbol('sym_yarn', yarn),
  symbol('sym_paw', paw),
  symbol('sym_bell', bell),
  symbol('sym_seven', seven),
  symbol('sym_mom', mom),
  sprite('scratch_foil', [FOIL, FOIL], foil),
  sprite('scratch_coin', [COIN, COIN], coin),
];
