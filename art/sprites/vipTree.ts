/**
 * Árbol Cósmico (Hito 7, docs/GDD.md §7.4): las piezas del árbol de mejoras permanentes. Los íconos de cada mejora
 * están en `vipIcons.ts`.
 *
 * - `vip_node`: la ficha de casino de cada nodo (26×26), una animación por palo y `locked` (dormida, del color de la
 *   noche). El centro es oscuro y hundido para que el ícono de 16×16 de la mejora se lea encima.
 * - `vip_node_ring`: aro de 30×30 que rodea la ficha: `owned` (tubo de neón celeste, ya comprada) y `maxed`
 *   (aro de oro con cuatro brillantes, al máximo).
 * - `vip_lock`: candado que tapa el ícono de los nodos que todavía no se pueden comprar.
 * - `vip_suit`: los palos (♦ ♠ ♥ ♣) en el color de su rama, para los carteles, y el 0 verde (la Ruleta).
 *
 * Colores de cada rama: ♦ oro, ♠ violeta (rare_epic), ♥ rosa neón (rare_mythic), ♣ verde fieltro.
 */
import type { PaletteName } from '../palette.ts';
import { CANVAS_LEGEND, drawn, inkOutline } from './canvasSprite.ts';
import { art, defineSprite, overlay, type Rows, type SpriteDef } from './dsl.ts';
import { finishIcon, OBJ } from './objectKit.ts';
import type { Ramp } from './sculpt.ts';
import { volume, type Ramps } from './volume.ts';

const NODE = 26;
const RING = 30;
const SUIT = 13;

/** Las letras con que se dibujan los palos (las usa también el aro de la ruleta). */
export const TREE_LEGEND = OBJ;

const still = (rows: Rows) => ({ fps: 1, loop: false, frames: [rows] });

/** Cuánto le da la luz (de arriba a la izquierda) a un punto del borde de un círculo: de -1 a 1. */
const lightAt = (dx: number, dy: number): number =>
  -(dx + dy) / (Math.max(0.001, Math.hypot(dx, dy)) * Math.SQRT2);
const toneAt = (ramp: Ramp, light: number): PaletteName =>
  ramp[light > 0.55 ? 0 : light > -0.15 ? 1 : light > -0.75 ? 2 : 3];

// ---- Ficha de cada nodo ------------------------------------------------------------------------

interface ChipColors {
  /** Del más claro al más oscuro. */
  body: Ramp;
  notch: readonly [PaletteName, PaletteName];
  /** El filete que rodea el centro. */
  trim: Ramp;
}
const GOLD: Ramp = ['gold_4', 'gold_3', 'gold_2', 'gold_1'];

const CHIP_COLORS: Record<
  'diamonds' | 'spades' | 'hearts' | 'clubs' | 'zero' | 'locked',
  ChipColors
> = {
  diamonds: {
    body: ['gold_4', 'gold_3', 'gold_2', 'gold_1'],
    notch: ['white', 'cream'],
    trim: ['white', 'gold_4', 'gold_3', 'gold_2'],
  },
  spades: {
    body: ['pastel_lilac', 'rare_epic', 'plum_2', 'plum_1'],
    notch: ['white', 'rare_common'],
    trim: GOLD,
  },
  hearts: {
    body: ['pink', 'rare_mythic', 'plum_3', 'plum_2'],
    notch: ['white', 'rare_common'],
    trim: GOLD,
  },
  clubs: {
    body: ['pastel_mint', 'felt_3', 'felt_2', 'felt_1'],
    notch: ['white', 'cream'],
    trim: GOLD,
  },
  // El cero verde de la ruleta: verde fieltro con muescas doradas.
  zero: {
    body: ['felt_3', 'felt_lit', 'felt_2', 'felt_1'],
    notch: ['gold_4', 'gold_3'],
    trim: GOLD,
  },
  locked: {
    body: ['fur_black_1', 'night_3', 'night_2', 'night_1'],
    notch: ['grey_2', 'grey_1'],
    trim: ['grey_2', 'grey_1', 'night_3', 'night_2'],
  },
};

function nodeChip({ body, notch, trim }: ChipColors): Rows {
  const mid = NODE / 2;
  return drawn(NODE, NODE, (c) => {
    // El canto, 1 px más abajo: le da peso.
    c.ellipse(mid, mid + 0.6, 11.8, 11.8, body[3]);
    c.forEach((x, y) => {
      const [dx, dy] = [x + 0.5 - mid, y + 0.5 - mid + 0.4];
      const d = Math.hypot(dx, dy);
      if (d > 11.8) return;
      const light = lightAt(dx, dy);
      if (d <= 8.4) {
        // El centro, hundido: la sombra le cae del lado de la luz.
        c.set(x, y, d > 7.3 && light > 0.1 ? 'ink' : 'night_1');
        return;
      }
      if (d <= 9.4) return c.set(x, y, toneAt(trim, -light));
      // Ocho muescas en el borde, como una ficha de póker.
      const step = Math.PI / 4;
      const a = Math.atan2(dy, dx) + Math.PI * 2;
      const off = Math.abs((a % step) - step / 2) * d;
      if (off < 1.6) c.set(x, y, notch[light > -0.2 ? 0 : 1]);
      else c.set(x, y, toneAt(body, light + (d > 10.8 ? 0.15 : -0.1)));
    });
    inkOutline(c);
  });
}

export const vipNode = defineSprite({
  id: 'vip_node',
  group: 'renacer',
  size: [NODE, NODE],
  legend: CANVAS_LEGEND,
  animations: {
    diamonds: still(nodeChip(CHIP_COLORS.diamonds)),
    spades: still(nodeChip(CHIP_COLORS.spades)),
    hearts: still(nodeChip(CHIP_COLORS.hearts)),
    clubs: still(nodeChip(CHIP_COLORS.clubs)),
    zero: still(nodeChip(CHIP_COLORS.zero)),
    locked: still(nodeChip(CHIP_COLORS.locked)),
  },
});

/** El aro que rodea la ficha: qué color va a cada distancia del centro y según la luz. */
function ring(color: (d: number, light: number) => PaletteName | null, gems = false): Rows {
  const mid = RING / 2;
  return drawn(RING, RING, (c) => {
    c.forEach((x, y) => {
      const [dx, dy] = [x + 0.5 - mid, y + 0.5 - mid];
      c.set(x, y, color(Math.hypot(dx, dy), lightAt(dx, dy)));
    });
    if (!gems) return;
    for (const [x, y] of [
      [mid - 1, 0],
      [mid - 1, RING - 3],
      [0, mid - 1],
      [RING - 3, mid - 1],
    ] as const) {
      const [w, h] = y === mid - 1 ? [3, 2] : [2, 3];
      c.rect(x, y, w, h, 'rare_special');
      c.set(x, y, 'white');
    }
  });
}

export const vipNodeRing = defineSprite({
  id: 'vip_node_ring',
  group: 'renacer',
  size: [RING, RING],
  legend: CANVAS_LEGEND,
  animations: {
    // Comprada: un tubo de neón celeste.
    owned: still(
      ring((d, light) =>
        d > 15 || d < 13
          ? null
          : d < 14
            ? light > 0.8 || light < -0.9
              ? 'white'
              : 'rare_special'
            : light > 0
              ? 'rare_special'
              : 'teal_2',
      ),
    ),
    // Al máximo: aro de oro con un brillante a cada lado.
    maxed: still(
      ring(
        (d, light) => (d > 15 || d < 13 ? null : toneAt(GOLD, d < 14 ? light + 0.5 : light - 0.2)),
        true,
      ),
    ),
  },
});

/** El candado: la cerradura es una cabeza de gato. */
export const vipLock = defineSprite({
  id: 'vip_lock',
  group: 'renacer',
  size: [11, 11],
  legend: OBJ,
  animations: {
    default: still(
      finishIcon(art`
        ...........
        ....wqs....
        ...q...S...
        ...q...S...
        ..lyyyyyY..
        ..lyAyAyU..
        ..yyAAAyU..
        ..yyyAyYU..
        ..YYYUUUU..
        ...........
        ...........
      `),
    ),
  },
});

// ---- Palos -------------------------------------------------------------------------------------

type SuitKind = 'diamonds' | 'spades' | 'hearts' | 'clubs';

const SUIT_SHAPES: Readonly<Record<SuitKind, Rows>> = {
  diamonds: art`
    .............
    ......#......
    .....###.....
    ....#####....
    ...#######...
    ..#########..
    .###########.
    ..#########..
    ...#######...
    ....#####....
    .....###.....
    ......#......
    .............
  `,
  spades: art`
    .............
    ......#......
    .....###.....
    ....#####....
    ...#######...
    ..#########..
    .###########.
    .###########.
    .####.#.####.
    ..##..#..##..
    .....###.....
    ....#####....
    .............
  `,
  hearts: art`
    .............
    ..###...###..
    .#####.#####.
    .###########.
    .###########.
    .###########.
    ..#########..
    ...#######...
    ....#####....
    .....###.....
    ......#......
    .............
    .............
  `,
  clubs: art`
    .............
    .....###.....
    ....#####....
    ....#####....
    ..##.###.##..
    .###########.
    .###########.
    .####.#.####.
    ..##..#..##..
    .....###.....
    ....#####....
    .............
    .............
  `,
};
const SUIT_RAMPS: Readonly<Record<SuitKind, Ramps>> = {
  diamonds: { '#': ['l', 'y', 'Y', 'U'] },
  spades: { '#': ['L', 'E', 'E', 'Z'] },
  hearts: { '#': ['p', 'm', 'm', 'P'] },
  clubs: { '#': ['M', 'h', 'h', 'g'] },
};

/** El palo de una rama, con volumen, un brillo y contorno (13×13). También lo usa el aro de la ruleta. */
export function suitIcon(kind: SuitKind): Rows {
  const ball = { cx: 6.5, cy: 6.5, rx: 7.2, ry: 7.2 };
  const cuts = { light: 0.86, base: 0.2, shade: -0.15 };
  return finishIcon(volume(SUIT_SHAPES[kind], ball, SUIT_RAMPS[kind], undefined, cuts));
}

/** El 0 verde de la ruleta, del tamaño de un palo: la marca de la Ruleta en los carteles. */
const zeroBadge = (() => {
  const digit = art`
    .www.
    wC.Cw
    wC.Cw
    wC.Cw
    wC.Cw
    wC.Cw
    .CCC.
  `;
  const disc = Array.from({ length: SUIT }, (_, y) =>
    Array.from({ length: SUIT }, (_, x) => (Math.hypot(x - 6, y - 6) <= 5.6 ? '#' : '.')).join(''),
  );
  const ball = { cx: 6.5, cy: 6.5, rx: 6.6, ry: 6.6 };
  return finishIcon(overlay(volume(disc, ball, { '#': ['M', 'h', 'g', 'G'] }), digit, 4, 3));
})();

export const vipSuit = defineSprite({
  id: 'vip_suit',
  group: 'renacer',
  size: [SUIT, SUIT],
  legend: OBJ,
  animations: {
    diamonds: still(suitIcon('diamonds')),
    spades: still(suitIcon('spades')),
    hearts: still(suitIcon('hearts')),
    clubs: still(suitIcon('clubs')),
    zero: still(zeroBadge),
  },
});

export const VIP_TREE_SPRITES: readonly SpriteDef[] = [vipNode, vipNodeRing, vipLock, vipSuit];
