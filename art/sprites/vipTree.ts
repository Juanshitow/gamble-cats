/**
 * Árbol Cósmico (Hito 7, docs/GDD.md §7.4): las piezas del árbol de mejoras permanentes.
 *
 * - `vip_node`: la ficha de casino de cada nodo (26×26), una animación por palo y `locked` (gris).
 *   El centro es oscuro para que el ícono de 16×16 de la mejora se lea encima.
 * - `vip_node_ring`: aro de 30×30 que rodea la ficha: `owned` (cian neón, ya comprada) y `maxed`
 *   (doble aro dorado, al máximo).
 * - `vip_lock`: candado que tapa el ícono de los nodos que todavía no se pueden comprar.
 * - `vip_suit`: los palos (♦ ♠ ♥ ♣) en el color de su rama, para los carteles, y el 0 verde (la Ruleta).
 * - Íconos de 16×16 de las mejoras nuevas del árbol y de las mesas que llegan en el Hito 8.
 *
 * Colores de cada rama: ♦ oro, ♠ violeta (rare_epic), ♥ rosa neón (rare_mythic), ♣ verde fieltro.
 */
import {
  art,
  blank,
  defineSprite,
  ellipse,
  outline,
  overlay,
  polygon,
  recolor,
  shade,
  stroke,
  type Rows,
  type SpriteDef,
} from './dsl.ts';

const ICON = 16;
const NODE = 26;
const RING = 30;
const SUIT = 13;

/** Letras extra: los colores de las ramas que no están en la leyenda estándar. */
export const TREE_LEGEND = {
  e: 'rare_epic',
  v: 'pastel_lilac',
  m: 'rare_mythic',
  n: 'rare_special',
  u: 'rare_uncommon',
} as const;

/** Cambia cada píxel de una silueta según su posición (rayas, tramas). */
function paint(rows: Rows, fn: (ch: string, x: number, y: number) => string): Rows {
  return rows.map((row, y) => [...row].map((ch, x) => (ch === '.' ? ch : fn(ch, x, y))).join(''));
}

function one(id: string, size: readonly [number, number], rows: Rows): SpriteDef {
  return defineSprite({
    id,
    group: 'renacer',
    size,
    legend: TREE_LEGEND,
    animations: { default: { fps: 1, loop: false, frames: [rows] } },
  });
}

// ---- Ficha de cada nodo ------------------------------------------------------------------------

interface ChipColors {
  base: string;
  dark: string;
  light: string;
  notch: string;
}

const CHIP_COLORS: Record<
  'diamonds' | 'spades' | 'hearts' | 'clubs' | 'zero' | 'locked',
  ChipColors
> = {
  diamonds: { base: 'y', dark: 'Y', light: 'l', notch: 'C' },
  spades: { base: 'e', dark: '3', light: 'v', notch: 'w' },
  hearts: { base: 'm', dark: 'r', light: 'p', notch: 'w' },
  clubs: { base: 'h', dark: 'g', light: 'u', notch: 'C' },
  // El cero verde de la ruleta: verde fieltro con muescas doradas y filete crema.
  zero: { base: 'g', dark: 'G', light: 'C', notch: 'y' },
  locked: { base: 'S', dark: '2', light: 's', notch: '3' },
};

function nodeChip(c: ChipColors): Rows {
  const mid = NODE / 2;
  let s = ellipse(NODE, NODE, mid, mid, 12, 12, c.base);
  // Muescas del canto, como una ficha de póker (8, repartidas).
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    s = overlay(
      s,
      ellipse(NODE, NODE, mid + Math.cos(a) * 10.4, mid + Math.sin(a) * 10.4, 1.7, 1.7, c.notch),
    );
  }
  s = shade(s, { side: 'right', depth: 1, from: c.base, to: c.dark });
  s = shade(s, { side: 'bottom', depth: 1, from: c.base, to: c.dark });
  s = shade(s, { side: 'top', depth: 1, from: c.base, to: c.light });
  // Centro oscuro con un filete del color de la rama: ahí va el ícono.
  s = overlay(s, ellipse(NODE, NODE, mid, mid, 9.4, 9.4, c.light));
  s = overlay(s, ellipse(NODE, NODE, mid, mid, 8.5, 8.5, '1'));
  return outline(s);
}

const chipAnim = (rows: Rows) => ({ fps: 1, loop: false, frames: [rows] });

export const vipNode = defineSprite({
  id: 'vip_node',
  group: 'renacer',
  size: [NODE, NODE],
  legend: TREE_LEGEND,
  animations: {
    diamonds: chipAnim(nodeChip(CHIP_COLORS.diamonds)),
    spades: chipAnim(nodeChip(CHIP_COLORS.spades)),
    hearts: chipAnim(nodeChip(CHIP_COLORS.hearts)),
    clubs: chipAnim(nodeChip(CHIP_COLORS.clubs)),
    zero: chipAnim(nodeChip(CHIP_COLORS.zero)),
    locked: chipAnim(nodeChip(CHIP_COLORS.locked)),
  },
});

/** Aro alrededor de la ficha: un anillo de `width` px a radio `r`, con brillitos opcionales. */
function ring(r: number, width: number, ch: string): Rows {
  const mid = RING / 2;
  return overlay(
    ellipse(RING, RING, mid, mid, r, r, ch),
    ellipse(RING, RING, mid, mid, r - width, r - width, '_'),
  );
}

export const vipNodeRing = defineSprite({
  id: 'vip_node_ring',
  group: 'renacer',
  size: [RING, RING],
  legend: TREE_LEGEND,
  animations: {
    // Comprada: aro cian neón con cuatro destellos blancos.
    owned: chipAnim(
      [
        [15, 0],
        [0, 15],
        [29, 15],
        [15, 29],
      ].reduce((s, [x, y]) => overlay(s, art`w`, x, y), ring(14.9, 1.2, 'n')),
    ),
    // Al máximo: doble aro dorado.
    maxed: chipAnim(overlay(ring(14.9, 1.2, 'y'), ring(13.6, 0.9, 'l'))),
  },
});

export const vipLock = one(
  'vip_lock',
  [11, 11],
  outline(art`
    ...........
    ....sss....
    ...s...s...
    ...s...s...
    ..yyyyyyy..
    ..lyyyyyY..
    ..yyykyyY..
    ..yyykyyY..
    ..YYYYYYY..
    ...........
    ...........
  `),
);

// ---- Palos -------------------------------------------------------------------------------------

function suitShape(kind: 'diamonds' | 'spades' | 'hearts' | 'clubs', ch: string): Rows {
  const S = SUIT;
  switch (kind) {
    case 'diamonds':
      return polygon(
        S,
        S,
        [
          [6.5, 0.6],
          [11.4, 6.5],
          [6.5, 12.4],
          [1.6, 6.5],
        ],
        ch,
      );
    case 'hearts':
      return overlay(
        overlay(ellipse(S, S, 4, 4.4, 3, 2.9, ch), ellipse(S, S, 9, 4.4, 3, 2.9, ch)),
        polygon(
          S,
          S,
          [
            [1.1, 5],
            [11.9, 5],
            [6.5, 11.8],
          ],
          ch,
        ),
      );
    case 'spades':
      return recolor(
        art`
          .............
          ......#......
          .....###.....
          ....#####....
          ...#######...
          ..#########..
          .###########.
          .###########.
          ..###.#.###..
          ......#......
          .....###.....
          ....#####....
          .............
        `,
        { '#': ch },
      );
    case 'clubs':
      return recolor(
        art`
          .............
          .....###.....
          ....#####....
          ....#####....
          ..##.###.##..
          .###########.
          .###########.
          ..###.#.###..
          ......#......
          .....###.....
          ....#####....
          .............
          .............
        `,
        { '#': ch },
      );
  }
}

/** El palo de una rama, con su color, sombra y contorno (13×13). También lo usa el aro de la ruleta. */
export function suitIcon(kind: 'diamonds' | 'spades' | 'hearts' | 'clubs'): Rows {
  const c = CHIP_COLORS[kind];
  let s = suitShape(kind, c.base);
  s = shade(s, { side: 'right', depth: 1, from: c.base, to: c.dark });
  s = shade(s, { side: 'top', depth: 1, from: c.base, to: c.light });
  return outline(s);
}

/** El 0 verde de la ruleta, del tamaño de un palo: la marca de la Ruleta en los carteles. */
const zeroBadge = (() => {
  const digit = ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'];
  const rows: string[] = [];
  for (let y = 0; y < SUIT; y++) {
    let row = '';
    for (let x = 0; x < SUIT; x++) {
      if (digit[y - 3]?.[x - 4] === '#') row += 'C';
      else row += Math.hypot(x - 6, y - 6) <= 5.6 ? (x + y < 10 ? 'h' : 'g') : '.';
    }
    rows.push(row);
  }
  return outline(rows);
})();

export const vipSuit = defineSprite({
  id: 'vip_suit',
  group: 'renacer',
  size: [SUIT, SUIT],
  legend: TREE_LEGEND,
  animations: {
    diamonds: chipAnim(suitIcon('diamonds')),
    spades: chipAnim(suitIcon('spades')),
    hearts: chipAnim(suitIcon('hearts')),
    clubs: chipAnim(suitIcon('clubs')),
    zero: chipAnim(zeroBadge),
  },
});

// ---- Íconos de las mejoras nuevas --------------------------------------------------------------

/** Gran Apostador (dinero ×2): galera negra con cinta dorada. */
const highRoller = outline(art`
  ................
  ................
  ................
  ....32222221....
  ....32222221....
  ....32222221....
  ....32222221....
  ....32222221....
  ....yyyyyyyY....
  ....YYYYYYYU....
  ....32222221....
  .32222222222221.
  ..111111111111..
  ................
  ................
  ................
`);

/** Una huella grande: cuatro deditos y la almohadilla. */
const PAW = art`
  ................
  ................
  ....wpp..wpp....
  ....ppp..ppp....
  ....pmm..pmm....
  .wpp........wpp.
  .ppp........ppp.
  .pmm........pmm.
  .....pppppp.....
  ....wwpppppp....
  ...pppppppppp...
  ...pppppppppp...
  ...ppppppppmm...
  ....mmmmmmmm....
  ................
  ................
`;

/** Fuerza Felina (+poder de click): la huella rosa. */
const felineStrength = outline(PAW);

/** Patita Heredada (auto-clicks): la huella de metal de la Patita Mecánica, con su remache. */
const inheritedPaw = outline(
  overlay(
    recolor(PAW, { p: 's', m: 'S' }),
    art`
    .yy.
    yllY
    yYYY
    .YY.
  `,
    6,
    9,
  ),
);

/** Garra Afilada (+críticos): tres arañazos. */
const sharpClaw = (() => {
  let s = blank(ICON, ICON);
  for (const pts of [
    [
      [14.2, 2],
      [11.8, 7.5],
      [9.4, 13],
    ],
    [
      [10.6, 1.4],
      [8.2, 7.4],
      [5.8, 13.6],
    ],
    [
      [7, 2],
      [4.6, 7.5],
      [2.2, 13],
    ],
  ] as [number, number][][])
    s = overlay(s, stroke(ICON, ICON, pts, 0.72, 'w'));
  s = shade(s, { side: 'right', depth: 1, from: 'w', to: 's' });
  return outline(s);
})();

/** Combo Eterno (+combo máximo): una llama. */
const eternalCombo = (() => {
  let s = overlay(
    ellipse(ICON, ICON, 8, 10.4, 5.4, 4.6, 'x'),
    polygon(
      ICON,
      ICON,
      [
        [2.8, 10],
        [8, 0.8],
        [13.2, 10],
      ],
      'x',
    ),
  );
  s = overlay(
    s,
    polygon(
      ICON,
      ICON,
      [
        [10, 8],
        [13.6, 3.2],
        [12.8, 10],
      ],
      'x',
    ),
  );
  s = shade(s, { side: 'right', depth: 1, from: 'x', to: 't' });
  s = overlay(s, ellipse(ICON, ICON, 8, 11.2, 3.4, 3.2, 'y'));
  s = overlay(
    s,
    polygon(
      ICON,
      ICON,
      [
        [4.8, 11],
        [8, 4.6],
        [11.2, 11],
      ],
      'y',
    ),
  );
  s = overlay(s, ellipse(ICON, ICON, 8, 12, 1.8, 1.8, 'l'));
  return outline(s);
})();

/** Nido Generoso (a veces un huevo de más): dos huevos en un nido de ramitas. */
const generousNest = (() => {
  const egg = (cx: number, cy: number): Rows => {
    let e = ellipse(ICON, ICON, cx, cy, 2.7, 3.4, 'C');
    e = shade(e, { side: 'right', depth: 1, from: 'C', to: 'q' });
    return overlay(e, art`w`, Math.round(cx - 1.5), Math.round(cy - 2));
  };
  let s = overlay(egg(5.8, 7.4), egg(10.4, 7.8));
  const nest = paint(ellipse(ICON, ICON, 8, 11.8, 7.3, 3.1, 'Y'), (_, x, y) =>
    (x + 2 * y) % 5 === 0 ? 'U' : (x - y) % 4 === 0 ? 'y' : 'Y',
  );
  s = overlay(s, nest);
  return outline(s);
})();

/** Brillo Dorado (más gatos dorados): un huevo de oro con un destello. */
const goldenGlow = (() => {
  let s = ellipse(ICON, ICON, 7, 9.2, 4.6, 5.8, 'y');
  s = shade(s, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  s = shade(s, { side: 'bottom', depth: 1, from: 'y', to: 'Y' });
  s = shade(s, { side: 'top', depth: 1, from: 'y', to: 'l' });
  s = overlay(
    s,
    art`
    w.
    ww
    .w
  `,
    4,
    6,
  );
  s = overlay(
    s,
    art`
    .w.
    wlw
    .w.
  `,
    11,
    1,
  );
  return outline(s);
})();

/** Barredora Heredada (abrir pasando el mouse): una escoba. */
const inheritedSweep = (() => {
  let s = stroke(
    ICON,
    ICON,
    [
      [13.4, 1.6],
      [7.4, 8],
    ],
    0.85,
    'U',
  );
  s = overlay(
    s,
    polygon(
      ICON,
      ICON,
      [
        [6.4, 6.6],
        [10, 10.2],
        [5, 15],
        [0.8, 10.8],
      ],
      'y',
    ),
  );
  s = paint(s, (ch, x, y) => (ch === 'y' && (x + y) % 3 === 0 ? 'Y' : ch));
  s = overlay(
    s,
    stroke(
      ICON,
      ICON,
      [
        [6, 7.4],
        [8.6, 10],
      ],
      0.9,
      'r',
    ),
  );
  return outline(s);
})();

/** Señuelo Dorado (Fichas Doradas más seguido): un imán con una ficha dorada. */
const goldenLure = (() => {
  let s = stroke(
    ICON,
    ICON,
    [
      [3.6, 1.8],
      [3.6, 8.6],
      [8, 13],
      [12.4, 8.6],
      [12.4, 1.8],
    ],
    1.9,
    'r',
  );
  s = paint(s, (ch, _x, y) => (y <= 3 ? 's' : ch));
  s = shade(s, { side: 'left', depth: 1, from: 'r', to: 't' });
  s = overlay(s, ellipse(ICON, ICON, 8, 5, 2.1, 2.1, 'y'));
  s = overlay(s, art`l`, 7, 4);
  return outline(s);
})();

/** Cliente Habitual (el Crupier viene más): el timbre del mostrador. */
const regularClient = (() => {
  let s = ellipse(ICON, ICON, 8, 11, 5.8, 6, 'y');
  s = s.map((row, y) => (y > 10 ? '.'.repeat(ICON) : row));
  s = shade(s, { side: 'right', depth: 1, from: 'y', to: 'Y' });
  s = overlay(
    s,
    art`
    ll
    l.
  `,
    4,
    6,
  );
  s = overlay(
    s,
    art`
    .yy.
    ..Y.
  `,
    6,
    3,
  );
  s = overlay(
    s,
    art`
    YYYYYYYYYYYYYY
    UUUUUUUUUUUUUU
  `,
    1,
    11,
  );
  return outline(s);
})();

/** Tragamonedas (Hito 8): una maquinita con tres sietes. */
const slotsTable = outline(art`
  ................
  ................
  ................
  .yyyyyyyyyyyyy..
  .YYYYYYYYYYYYYs.
  .rr.........rrs.
  .rrwwwrwwwrwwwr.
  .rr..wr..wr..wr.
  .rr.wwr.wwr.wwr.
  .rr.wwr.wwr.wwr.
  .rrrrrrrrrrrrrr.
  .RRRRRRRRRRRRRR.
  .yyyyyyyyyyyyyy.
  .UUUUUUUUUUUUUU.
  ................
  ................
`);

/** Blackjack (Hito 8): una carta boca abajo y un as encima. */
const blackjackTable = outline(art`
  ................
  ..rrrrrr........
  ..rtrtrt........
  ..rrrrrr........
  ..rtrCCCCCCC....
  ..rrrCkCCCCC....
  ..rtrCkCCCCC....
  ..rrrCCCtCCC....
  ..rtrCCtttCC....
  ..rrrCtttttC....
  ..rtrCCCtCCC....
  ..rrrCCCCCCC....
  .....CCCCCkC....
  .....CCCCCkC....
  .....CCCCCCC....
  ................
`);

/** Rasca y Gana (Hito 8): un boleto con la zona plateada a medio raspar y la moneda. */
const scratchTable = outline(art`
  ................
  ................
  ................
  .CCCCCCCCCCCCCC.
  .CyyyyyyyyyyyyC.
  .CCCCCCCCCCCCCC.
  .CssSsSsCCtCtCC.
  .CsSsSsSCCCtCCC.
  .CssSsSsCCtCtCC.
  .CCCCCCCCCCyyy..
  .CCCCCCCCCylyyY.
  ..........yyyYY.
  ...........YYY..
  ................
  ................
  ................
`);

/** Dados (Hito 8): dos dados, uno arriba del otro. */
const diceTable = outline(art`
  ................
  ................
  .........wwwwww.
  .........wkwwkq.
  .........wwwwwq.
  .........wwwwwq.
  .........wkwwkq.
  .........qqqqqq.
  .CCCCCC.........
  .CkCCCq.........
  .CCCCCq.........
  .CCCCCq.........
  .CCCCkq.........
  .qqqqqq.........
  ................
  ................
`);

/** Ruleta: la rueda vista desde arriba, con el 0 verde arriba y la cruz dorada en el medio. */
const rouletteTable = (() => {
  const rows: string[] = [];
  for (let y = 0; y < ICON; y++) {
    let row = '';
    for (let x = 0; x < ICON; x++) {
      const dx = x + 0.5 - 8;
      const dy = y + 0.5 - 8;
      const d = Math.hypot(dx, dy);
      if (d > 7.2) row += '.';
      else if (d > 5.9) row += dx + dy < -2 ? 'l' : dx + dy > 3 ? 'Y' : 'y';
      else if (d > 3.4) {
        // 12 casillas alternadas; la de arriba es el 0.
        const a = (Math.atan2(dy, dx) + Math.PI / 2 + Math.PI * 2 + Math.PI / 12) % (Math.PI * 2);
        const i = Math.floor(a / (Math.PI / 6));
        row += i === 0 ? 'h' : i % 2 === 0 ? 'r' : '1';
      } else if (d > 1.6) row += 'U';
      else row += 'l';
    }
    rows.push(row);
  }
  return outline(rows);
})();

function icon(id: string, rows: Rows): SpriteDef {
  return one(id, [ICON, ICON], rows);
}

export const VIP_TREE_SPRITES: readonly SpriteDef[] = [
  vipNode,
  vipNodeRing,
  vipLock,
  vipSuit,
  icon('vip_high_roller', highRoller),
  icon('vip_feline_strength', felineStrength),
  icon('vip_inherited_paw', inheritedPaw),
  icon('vip_sharp_claw', sharpClaw),
  icon('vip_eternal_combo', eternalCombo),
  icon('vip_generous_nest', generousNest),
  icon('vip_golden_glow', goldenGlow),
  icon('vip_inherited_sweep', inheritedSweep),
  icon('vip_golden_lure', goldenLure),
  icon('vip_regular_client', regularClient),
  icon('vip_slots_table', slotsTable),
  icon('vip_blackjack_table', blackjackTable),
  icon('vip_scratch_table', scratchTable),
  icon('vip_dice_table', diceTable),
  icon('vip_roulette_table', rouletteTable),
];
