/**
 * Las cartas de la casa en el Blackjack (`card`, 23×31: la carta de 22×30 y su sombra de 1 px sobre el tapete). Las
 * tuyas son las mismas en grande: `cardsBig.ts`.
 *
 * - `c0` … `c51`: cada carta, como las cuenta el core (src/core/minigames/blackjack.ts): el palo es
 *   `n / 13` (picas, corazones, diamantes, tréboles) y `n % 13` la figura (As, 2…10, J, Q, K). Arriba
 *   a la izquierda y abajo a la derecha, la figura y el palo chicos; en el medio, el palo grande. La J,
 *   la Q y la K son **retratos de gatos**: un gatito gris con boina y pluma, una gata blanca con
 *   tiara y un gato naranja con corona. El As lleva su palo dentro de un aro dorado.
 * - `back`: el dorso, de terciopelo rojo con filete dorado, rayos déco y una cabeza de gato de oro en el medio.
 * - `f0` · `f1` · `f2`: para darla vuelta sin rotar nada (rompería los píxeles): el dorso angosto, el
 *   canto y el frente angosto, en blanco. Después va la carta de verdad.
 */
import { CARD } from '../backgrounds/blackjackLayout.ts';
import type { PaletteName } from '../palette.ts';
import { PixelCanvas } from './canvas.ts';
import { drawn, inkOutline } from './canvasSprite.ts';
import { art, type Rows, type SpriteDef } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';

const { w: W, h: H } = CARD;
const SW = CARD.sprite.w;
const SH = CARD.sprite.h;

export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
export type Suit = (typeof SUITS)[number];
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

// ---- Letras y palos -------------------------------------------------------------------------------

/** La figura, en 3×5 (el 10 en 5×5). */
const GLYPHS: Readonly<Record<string, Rows>> = {
  A: art`
    .#.
    #.#
    ###
    #.#
    #.#
  `,
  '2': art`
    ##.
    ..#
    .#.
    #..
    ###
  `,
  '3': art`
    ##.
    ..#
    .#.
    ..#
    ##.
  `,
  '4': art`
    #.#
    #.#
    ###
    ..#
    ..#
  `,
  '5': art`
    ###
    #..
    ##.
    ..#
    ##.
  `,
  '6': art`
    .##
    #..
    ###
    #.#
    ###
  `,
  '7': art`
    ###
    ..#
    .#.
    .#.
    .#.
  `,
  '8': art`
    ###
    #.#
    ###
    #.#
    ###
  `,
  '9': art`
    ###
    #.#
    ###
    ..#
    ##.
  `,
  '10': art`
    #.###
    #.#.#
    #.#.#
    #.#.#
    #.###
  `,
  J: art`
    ..#
    ..#
    ..#
    #.#
    .#.
  `,
  Q: art`
    .#.
    #.#
    #.#
    ##.
    .##
  `,
  K: art`
    #.#
    #.#
    ##.
    #.#
    #.#
  `,
};

/** El palo chico (5×5) de las esquinas. */
export const SMALL: Readonly<Record<Suit, Rows>> = {
  spades: art`
    ..#..
    .###.
    #####
    ..#..
    .###.
  `,
  hearts: art`
    ##.##
    #####
    #####
    .###.
    ..#..
  `,
  diamonds: art`
    ..#..
    .###.
    #####
    .###.
    ..#..
  `,
  clubs: art`
    .###.
    .###.
    #####
    #####
    ..#..
  `,
};

/** El palo grande (9×9) del medio. */
const BIG: Readonly<Record<Suit, Rows>> = {
  spades: art`
    ....#....
    ...###...
    ..#####..
    .#######.
    #########
    #########
    .##.#.##.
    ....#....
    ...###...
  `,
  hearts: art`
    .##...##.
    ####.####
    #########
    #########
    .#######.
    ..#####..
    ...###...
    ....#....
    .........
  `,
  diamonds: art`
    ....#....
    ...###...
    ..#####..
    .#######.
    #########
    .#######.
    ..#####..
    ...###...
    ....#....
  `,
  clubs: art`
    ...###...
    ..#####..
    ..#####..
    .##.#.##.
    #########
    #########
    .##.#.##.
    ....#....
    ...###...
  `,
};

interface Ink {
  base: PaletteName;
  shine: PaletteName;
}
const RED: Ink = { base: 'velvet_2', shine: 'velvet_3' };
const BLACK: Ink = { base: 'night_1', shine: 'night_3' };
export const inkOf = (suit: Suit): Ink => (suit === 'hearts' || suit === 'diamonds' ? RED : BLACK);

/** Estampa un dibujo de `#` en (x, y); con `flip`, dado vuelta (como la esquina de abajo). */
export function stamp(
  c: PixelCanvas,
  rows: Rows,
  x: number,
  y: number,
  color: PaletteName,
  flip = false,
): void {
  const h = rows.length;
  rows.forEach((row, ry) => {
    [...row].forEach((ch, rx) => {
      if (ch !== '#') return;
      const px = flip ? x + row.length - 1 - rx : x + rx;
      const py = flip ? y + h - 1 - ry : y + ry;
      c.set(px, py, color);
    });
  });
}

/** El palo grande con su brillo arriba a la izquierda (de donde viene la luz). */
function bigSuit(c: PixelCanvas, suit: Suit, x: number, y: number): void {
  const ink = inkOf(suit);
  stamp(c, BIG[suit], x, y, ink.base);
  const rows = BIG[suit];
  // El brillo: el primer píxel de cada una de las filas de arriba.
  for (let ry = 1; ry < 4; ry++) {
    const row = rows[ry] ?? '';
    const first = row.indexOf('#');
    if (first >= 0 && row[first + 1] === '#') c.set(x + first + 1, y + ry, ink.shine);
  }
}

// ---- La carta ---------------------------------------------------------------------------------------

/** El papel: contorno de tinta con esquinas redondeadas, blanco con sombra crema y la sombra en el tapete. */
function paper(c: PixelCanvas, x0 = 0, w: number = W): void {
  c.rect(x0 + 1, 0, w - 2, H, 'ink');
  c.rect(x0, 1, w, H - 2, 'ink');
  c.rect(x0 + 1, 1, w - 2, H - 2, 'white');
  c.vline(x0 + w - 2, 2, H - 3, 'cream');
  c.hline(x0 + 2, H - 2, w - 3, 'cream');
  // La sombra sobre el tapete, abajo y a la derecha.
  c.vline(x0 + w, 2, H - 2, 'felt_1');
  c.hline(x0 + 2, H, w - 1, 'felt_1');
}

/**
 * La figura y el palo chicos, uno al lado del otro, arriba a la izquierda; abajo a la derecha, el palo
 * dado vuelta. (La figura dada vuelta, a este tamaño, se confunde: un 9 parece un 6.)
 */
function corners(c: PixelCanvas, rank: string, suit: Suit): void {
  const glyph = GLYPHS[rank] ?? GLYPHS.A ?? [];
  const ink = inkOf(suit);
  const gw = glyph[0]?.length ?? 3;
  stamp(c, glyph, 2, 2, ink.base);
  stamp(c, SMALL[suit], 3 + gw, 2, ink.base);
  stamp(c, SMALL[suit], W - 7, H - 7, ink.base, true);
}

// ---- Los retratos de las figuras -------------------------------------------------------------------

interface Portrait {
  fur: PaletteName;
  shade: PaletteName;
  muzzle: PaletteName;
  eye: PaletteName;
  collar: PaletteName;
  collarShade: PaletteName;
  hat: 'cap' | 'tiara' | 'crown';
}

const PORTRAITS: Readonly<Record<'J' | 'Q' | 'K', Portrait>> = {
  J: {
    fur: 'grey_2',
    shade: 'grey_1',
    muzzle: 'white',
    eye: 'rare_special',
    collar: 'pastel_blue',
    collarShade: 'night_3',
    hat: 'cap',
  },
  Q: {
    fur: 'white',
    shade: 'rare_common',
    muzzle: 'white',
    eye: 'rare_epic',
    collar: 'pink',
    collarShade: 'rare_mythic',
    hat: 'tiara',
  },
  K: {
    fur: 'fur_orange_2',
    shade: 'fur_orange_1',
    muzzle: 'fur_cream',
    eye: 'felt_3',
    collar: 'velvet_2',
    collarShade: 'velvet_1',
    hat: 'crown',
  },
};

/** Un gato de frente de 14×15 con su sombrero y su cuello, en (x, y) (el cuello se corta abajo). */
function portrait(c: PixelCanvas, p: Portrait, x: number, y: number): void {
  const layer = new PixelCanvas(16, 16);
  const ox = 1;
  const oy = 0;
  // El cuello (capa) abajo.
  layer.ellipse(ox + 7, oy + 14.5, 6, 1.8, p.collar);
  layer.hline(ox + 2, oy + 15, 11, p.collarShade);
  layer.set(ox + 7, oy + 13, 'gold_3');
  // Orejas y cabeza.
  for (const [ex, dir] of [
    [ox + 2, 1],
    [ox + 12, -1],
  ] as const) {
    for (let i = 0; i < 4; i++) layer.hline(dir > 0 ? ex : ex - i, oy + 2 + i, i + 1, p.fur);
    layer.set(ex + dir, oy + 4, 'pink');
  }
  layer.ellipse(ox + 7, oy + 8.5, 6.2, 4.6, p.fur);
  // La sombra de abajo a la derecha, y el cachete rosado.
  layer.hline(ox + 3, oy + 12, 9, p.shade);
  layer.vline(ox + 12, oy + 8, 3, p.shade);
  layer.vline(ox + 11, oy + 10, 2, p.shade);
  layer.set(ox + 3, oy + 10, 'pink');
  layer.set(ox + 11, oy + 10, 'pink');
  // Ojos, hocico y nariz.
  for (const ex of [ox + 4, ox + 9]) {
    // Ojos grandes: tinta, un brillo y el color abajo.
    layer.rect(ex, oy + 6, 2, 3, 'ink');
    layer.set(ex, oy + 6, 'white');
    layer.hline(ex, oy + 8, 2, p.eye);
  }
  layer.rect(ox + 6, oy + 10, 3, 2, p.muzzle);
  layer.set(ox + 7, oy + 10, 'pink');
  layer.set(ox + 6, oy + 11, 'ink');
  layer.set(ox + 8, oy + 11, 'ink');
  // El sombrero.
  if (p.hat === 'crown') {
    layer.rect(ox + 4, oy + 2, 7, 2, 'gold_3');
    for (const px of [ox + 4, ox + 7, ox + 10]) layer.set(px, oy + 1, 'gold_3');
    layer.hline(ox + 4, oy + 3, 7, 'gold_2');
    layer.set(ox + 7, oy + 2, 'velvet_3');
    layer.set(ox + 5, oy + 2, 'gold_4');
  } else if (p.hat === 'tiara') {
    layer.hline(ox + 5, oy + 3, 5, 'gold_3');
    layer.set(ox + 7, oy + 2, 'gold_3');
    layer.set(ox + 7, oy + 3, 'rare_mythic');
  } else {
    // Boina azul caída hacia un lado, con una pluma blanca.
    layer.rect(ox + 3, oy + 2, 8, 2, 'night_3');
    layer.hline(ox + 4, oy + 1, 6, 'night_3');
    layer.hline(ox + 3, oy + 3, 8, 'night_2');
    layer.set(ox + 11, oy + 0, 'white');
    layer.set(ox + 10, oy + 1, 'white');
    layer.set(ox + 12, oy + 0, 'cream');
  }
  inkOutline(layer);
  layer.forEach((lx, ly, color) => {
    if (color !== null) c.set(x + lx, y + ly, color);
  });
}

function face(rank: string, suit: Suit): Rows {
  return drawn(SW, SH, (c) => {
    paper(c);
    corners(c, rank, suit);
    const ink = inkOf(suit);
    if (rank === 'J' || rank === 'Q' || rank === 'K') {
      // El retrato sobre un fondo crema, con dos filetes del color del palo.
      c.rect(3, 8, 16, 15, 'cream');
      c.vline(3, 8, 15, ink.base);
      c.vline(18, 8, 15, ink.base);
      portrait(c, PORTRAITS[rank], 3, 7);
      return;
    }
    if (rank === 'A') {
      c.ellipse(11, 15, 7.5, 7.5, 'gold_2');
      c.ellipse(11, 15, 6.5, 6.5, 'gold_3');
      c.ellipse(11, 15, 5.5, 5.5, 'white');
      c.set(7, 10, 'gold_4');
      c.set(8, 9, 'gold_4');
    }
    bigSuit(c, suit, 7, 11);
  });
}

// ---- El dorso y la vuelta -----------------------------------------------------------------------------

const CAT = art`
  #.......#
  ##.....##
  #########
  #########
  ##.###.##
  #########
  .###.###.
  ..#####..
`;

function backPattern(c: PixelCanvas, x0: number, w: number, cat: boolean): void {
  c.rect(x0 + 2, 2, w - 4, H - 4, 'gold_2');
  c.hline(x0 + 2, 2, w - 4, 'gold_3');
  c.rect(x0 + 3, 3, w - 6, H - 6, 'velvet_2');
  // Rayos déco que salen del medio.
  const [cx, cy] = [x0 + w / 2, H / 2];
  for (let y = 3; y < H - 3; y++) {
    for (let x = x0 + 3; x < x0 + w - 3; x++) {
      const a = (Math.atan2(y + 0.5 - cy, x + 0.5 - cx) / Math.PI) * 8 + 16.5;
      if (Math.floor(a) % 2 === 0) c.set(x, y, 'velvet_1');
    }
  }
  if (!cat) return;
  c.ellipse(cx, cy, 6.8, 6.8, 'gold_2');
  c.ellipse(cx, cy, 5.9, 5.9, 'velvet_0');
  const px = x0 + Math.floor((w - 9) / 2);
  stamp(c, CAT, px + 1, 11, 'gold_1');
  stamp(c, CAT, px, 11, 'gold_3');
  c.hline(px, 13, 4, 'gold_4');
}

const back = drawn(SW, SH, (c) => {
  paper(c);
  backPattern(c, 0, W, true);
});

/** El dorso o el frente, angostos (a 14 px del ancho), centrados. */
function narrow(showBack: boolean): Rows {
  const w = 14;
  const x0 = Math.floor((W - w) / 2);
  return drawn(SW, SH, (c) => {
    paper(c, x0, w);
    if (showBack) backPattern(c, x0, w, false);
  });
}

/** De canto: una rayita de papel. */
const edge = drawn(SW, SH, (c) => {
  const x = Math.floor(W / 2) - 1;
  c.rect(x, 0, 3, H, 'ink');
  c.vline(x + 1, 1, H - 2, 'cream');
  c.vline(x + 3, 2, H - 2, 'felt_1');
});

const faces: [string, Rows][] = SUITS.flatMap((suit, s) =>
  RANKS.map((rank, r): [string, Rows] => [`c${s * 13 + r}`, face(rank, suit)]),
);

export const CARD_SPRITES: readonly SpriteDef[] = [
  canvasSprite('card', [SW, SH], {
    back: still(back),
    f0: still(narrow(true)),
    f1: still(edge),
    f2: still(narrow(false)),
    ...Object.fromEntries(faces.map(([state, rows]) => [state, still(rows)])),
  }),
];
