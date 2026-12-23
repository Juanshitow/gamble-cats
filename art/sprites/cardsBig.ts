/**
 * Tus cartas en el Blackjack (`card_big`, 29×41: la carta de 28×40 y su sombra de 1 px). Son las de `cards.ts`, con los
 * mismos estados (`c0`…`c51`, `back`, `f0`, `f1`, `f2`), pero dibujadas de nuevo a más tamaño, porque las tienes enfrente:
 *
 * - Arriba, la figura en letras gruesas y su palo. Eso es lo que se lee cuando una carta pisa a la otra.
 * - Del 2 al 10, el palo grande con carita de gato: negro de ojos dorados o rojo de ojos claros.
 * - El As, su palo dentro de un aro de oro con orejas.
 * - J, Q y K, retratos con volumen (`sculpt.ts`): el gris de boina y pluma, la blanca de tiara y el naranja de corona y
 *   capa de armiño, sobre rayos dorados.
 */
import { CARD_BIG } from '../backgrounds/blackjackLayout.ts';
import type { PaletteName } from '../palette.ts';
import type { PixelCanvas } from './canvas.ts';
import { inkOf, RANKS, SMALL, stamp, SUITS, type Suit } from './cards.ts';
import { drawn } from './canvasSprite.ts';
import { art, type Rows, type SpriteDef } from './dsl.ts';
import { canvasSprite, still } from './lounge.ts';
import { CAT_STAMP } from './objectKit.ts';
import { dome, line, paint, part, triangle, type P, type Ramp } from './sculpt.ts';

const { w: W, h: H, sprite } = CARD_BIG;
/** El medio del dibujo, debajo de la figura. */
const [CX, CY] = [W / 2, 25];

/** La figura, en 6×8 y trazo doble (el 10 en 9×8). */
const GLYPHS: Readonly<Record<string, Rows>> = {
  A: art`
    ..##..
    .####.
    ##..##
    ##..##
    ######
    ##..##
    ##..##
    ##..##
  `,
  '2': art`
    .####.
    ##..##
    ....##
    ...##.
    ..##..
    .##...
    ##....
    ######
  `,
  '3': art`
    .####.
    ##..##
    ....##
    ..###.
    ....##
    ....##
    ##..##
    .####.
  `,
  '4': art`
    ...###
    ..####
    .##.##
    ##..##
    ######
    ....##
    ....##
    ....##
  `,
  '5': art`
    ######
    ##....
    #####.
    ....##
    ....##
    ....##
    ##..##
    .####.
  `,
  '6': art`
    ..###.
    .##...
    ##....
    #####.
    ##..##
    ##..##
    ##..##
    .####.
  `,
  '7': art`
    ######
    ....##
    ...##.
    ...##.
    ..##..
    ..##..
    .##...
    .##...
  `,
  '8': art`
    .####.
    ##..##
    ##..##
    .####.
    ##..##
    ##..##
    ##..##
    .####.
  `,
  '9': art`
    .####.
    ##..##
    ##..##
    ##..##
    .#####
    ....##
    ...##.
    .###..
  `,
  '10': art`
    ##..####.
    ##.##..##
    ##.##..##
    ##.##..##
    ##.##..##
    ##.##..##
    ##.##..##
    ##..####.
  `,
  J: art`
    ...###
    ....##
    ....##
    ....##
    ....##
    ##..##
    ##..##
    .####.
  `,
  Q: art`
    .####.
    ##..##
    ##..##
    ##..##
    ##..##
    ##.###
    .####.
    ...###
  `,
  K: art`
    ##..##
    ##.##.
    ####..
    ###...
    ####..
    ##.##.
    ##..##
    ##..##
  `,
};

// ---- El papel --------------------------------------------------------------------------------------

function paper(c: PixelCanvas, x0 = 0, w: number = W): void {
  c.rect(x0 + 2, 0, w - 4, H, 'ink');
  c.rect(x0 + 1, 1, w - 2, H - 2, 'ink');
  c.rect(x0, 2, w, H - 4, 'ink');
  c.rect(x0 + 2, 1, w - 4, H - 2, 'white');
  c.rect(x0 + 1, 2, w - 2, H - 4, 'white');
  c.vline(x0 + w - 2, 3, H - 6, 'cream');
  c.hline(x0 + 3, H - 2, w - 5, 'cream');
  // La sombra sobre el tapete, abajo y a la derecha.
  c.vline(x0 + w, 3, H - 4, 'felt_1');
  c.hline(x0 + 3, H, w - 4, 'felt_1');
  c.set(x0 + w - 1, H - 1, 'felt_1');
}

/** Arriba, la figura y su palo. */
function heading(c: PixelCanvas, rank: string, suit: Suit): void {
  const glyph = GLYPHS[rank] ?? [];
  const { base } = inkOf(suit);
  stamp(c, glyph, 3, 3, base);
  stamp(c, SMALL[suit], 4 + (glyph[0]?.length ?? 6), 4, base);
}

// ---- Los palos --------------------------------------------------------------------------------------

/** ¿(u, v) cae en el palo? Va de −1 a 1 en los dos sentidos. */
function inSuit(suit: Suit, u: number, v: number): boolean {
  const ball = (cx: number, cy: number, r: number): boolean => Math.hypot(u - cx, v - cy) <= r;
  const x = Math.abs(u);
  const lobes = (y: number): boolean =>
    Math.hypot(x - 0.5, y + 0.4) <= 0.51 ||
    (y > -0.38 && x <= 1.02 - ((y + 0.2) / 1.2) ** 1.25 * 1.02);
  // El pie, que se abre abajo.
  const stem = v > 0.3 && x <= 0.1 + Math.max(0, v - 0.55) * 0.75;
  if (suit === 'diamonds') return x / 0.88 + Math.abs(v) <= 1.03;
  if (suit === 'hearts') return lobes(v);
  if (suit === 'spades') return (v < 0.72 && lobes(-v - 0.12)) || stem;
  return (
    ball(0, -0.5, 0.47) ||
    ball(-0.52, 0.22, 0.47) ||
    ball(0.52, 0.22, 0.47) ||
    (x < 0.3 && Math.abs(v) < 0.4) ||
    stem
  );
}

/** El palo de `size` px con luz de arriba a la izquierda y, si entra, carita de gato. */
function bigSuit(c: PixelCanvas, suit: Suit, cx: number, cy: number, size: number): void {
  const red = suit === 'hearts' || suit === 'diamonds';
  const [shine, base, deep]: readonly PaletteName[] = red
    ? ['velvet_3', 'velvet_2', 'velvet_1']
    : ['night_3', 'night_1', 'ink'];
  const r = size / 2;
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const [u, v] = [(x + 0.5 - cx) / r, (y + 0.5 - cy) / r];
      if (!inSuit(suit, u, v)) continue;
      const lit = -u * 0.5 - v * 0.7;
      c.set(x, y, (lit > 0.42 ? shine : lit < -0.42 ? deep : base) ?? 'ink');
    }
  // La cara: ojos grandes, naricita y boca.
  const ey = Math.round(cy + (suit === 'spades' ? 1 : suit === 'clubs' ? 0 : -2));
  const ex = Math.floor(cx);
  for (const x of [ex - 4, ex + 2]) {
    c.rect(x, ey, 2, 3, red ? 'white' : 'gold_3');
    c.rect(x, ey, 1, 1, red ? 'white' : 'gold_4');
    c.rect(x + (x < cx ? 1 : 0), ey + 1, 1, 2, 'ink');
  }
  c.hline(ex - 1, ey + 3, 2, 'pink');
}

// ---- Las figuras ------------------------------------------------------------------------------------

/** Rayos de oro detrás del retrato. */
function rays(c: PixelCanvas): void {
  for (let y = 13; y < H - 2; y++)
    for (let x = 2; x < W - 2; x++) {
      const a = (Math.atan2(y + 0.5 - 27, x + 0.5 - CX) / Math.PI) * 9 + 18.5;
      c.set(x, y, Math.floor(a) % 2 === 0 ? 'gold_4' : 'cream');
    }
  c.hline(2, 12, W - 4, 'gold_2');
}

interface Portrait {
  fur: Ramp;
  dress: Ramp;
  iris: PaletteName;
  extra: (c: PixelCanvas) => void;
}

const WHITE: Ramp = ['white', 'white', 'rare_common', 'grey_2'];
const GOLD: Ramp = ['gold_4', 'gold_3', 'gold_2', 'gold_1'];

const PORTRAITS: Readonly<Record<'J' | 'Q' | 'K', Portrait>> = {
  J: {
    fur: ['rare_common', 'grey_2', 'grey_1', 'fur_black_1'],
    dress: ['white', 'pastel_blue', 'teal_2', 'teal_1'],
    iris: 'rare_special',
    extra(c) {
      // Rayas de atigrado, la boina caída y la pluma.
      for (const x of [11, 14, 17]) c.vline(x - 1, 21, 2, 'grey_1');
      part(c, (p) =>
        paint(p, dome(12.5, 18.5, 9.5, 3.6), {
          ramp: ['night_3', 'night_3', 'night_2', 'night_1'],
        }),
      );
      c.hline(5, 21, 15, 'gold_2');
      for (const [x, y] of [
        [19, 17],
        [20, 16],
        [21, 15],
        [22, 14],
        [23, 14],
      ] as const) {
        c.set(x, y - 1, 'ink');
        c.rect(x, y, 1, 2, 'white');
        c.set(x, y + 2, 'grey_2');
      }
    },
  },
  Q: {
    fur: WHITE,
    dress: ['white', 'pink', 'rare_mythic', 'plum_2'],
    iris: 'rare_epic',
    extra(c) {
      // La tiara, con su gema; las pestañas y el collar de perlas.
      part(c, (p) => {
        for (let x = 8; x < 20; x++) {
          const rise = Math.max(0, 4 - Math.abs(x + 0.5 - CX) * 0.8);
          p.vline(
            x,
            Math.round(19 - rise),
            Math.round(2 + rise),
            x < 12 ? 'gold_4' : x < 17 ? 'gold_3' : 'gold_2',
          );
        }
      });
      c.rect(13, 17, 2, 2, 'rare_mythic');
      c.set(13, 17, 'pink');
      for (const s of [-1, 1] as const) {
        const x = s < 0 ? 7 : 20;
        c.set(x, 24, 'ink');
        c.set(x - (s < 0 ? 1 : -1), 23, 'ink');
      }
      for (let x = 9; x < 20; x += 2) c.set(x, 35 + (x === 9 || x === 19 ? -1 : 0), 'white');
    },
  },
  K: {
    fur: ['gold_4', 'fur_orange_2', 'fur_orange_1', 'fur_orange_0'],
    dress: ['velvet_3', 'velvet_2', 'velvet_1', 'velvet_0'],
    iris: 'felt_3',
    extra(c) {
      // La corona, con sus tres puntas y el rubí; el cuello de armiño.
      part(c, (p) => {
        for (let x = 6; x < 22; x++) {
          const k = Math.min(...[6.5, 14, 21.5].map((t) => Math.abs(x + 0.5 - t)));
          const rise = Math.max(0, 5 - k * 1.6);
          p.vline(
            x,
            Math.round(18 - rise),
            Math.round(3 + rise),
            x < 11 ? 'gold_4' : x < 17 ? 'gold_3' : 'gold_2',
          );
        }
      });
      c.hline(6, 20, 16, 'gold_1');
      c.rect(13, 17, 2, 2, 'velvet_3');
      c.set(13, 17, 'pink');
      c.set(8, 18, 'rare_special');
      c.set(19, 18, 'rare_special');
      part(c, (p) =>
        paint(p, (x, y) => (y < H - 2 ? dome(CX, 37, 9.5, 3)(x, y) : null), { ramp: WHITE }),
      );
      for (const [x, y] of [
        [7, 36],
        [11, 37],
        [16, 37],
        [20, 36],
      ] as const)
        c.set(x, y, 'ink');
    },
  },
};

function portrait(c: PixelCanvas, { fur, dress, iris, extra }: Portrait): void {
  const inside = (y: number): boolean => y < H - 2;
  const hy = 27;
  const bust = dome(CX, 41, 11.5, 8.5, 2.3);
  part(c, (p) => paint(p, (x, y) => (inside(y) ? bust(x, y) : null), { ramp: dress }));
  for (const s of [-1, 1] as const) {
    const at = (x: number, y: number): P => [CX + s * x, hy + y];
    part(c, (p) => paint(p, triangle(at(9, -13), at(2, -6), at(10.5, 0)), { ramp: fur }));
    const pink = triangle(at(8, -10), at(5, -6), at(9, -4));
    c.forEach((x, y) => {
      if (pink(x + 0.5, y + 0.5)) c.set(x, y, 'pink');
    });
  }
  part(c, (p) => paint(p, dome(CX, hy, 10.5, 8.2, 2.5), { ramp: fur, cuts: [0.1, -0.3] }));
  // El hocico, claro.
  c.ellipse(CX, hy + 4, 4.5, 3, 'white');
  for (const s of [-1, 1] as const) {
    const x = s < 0 ? 8 : 17;
    // Ojos redondos y brillantes: un brillo arriba y el color asomando abajo.
    c.rect(x, hy - 1, 3, 4, 'ink');
    c.set(x, hy, 'white');
    c.set(x + 2, hy + 1, iris);
    c.hline(x + 1, hy + 2, 2, iris);
    c.hline(s < 0 ? 5 : 21, hy + 4, 2, 'pink');
    for (const y of [3, 5])
      line(
        c,
        [CX + s * 9 - (s < 0 ? 1 : 0), hy + y],
        [CX + s * 12 - (s < 0 ? 1 : 0), hy + y + (y === 3 ? -1 : 1)],
        'grey_1',
      );
  }
  c.hline(13, hy + 2, 2, 'pink');
  // Una sonrisa chiquita.
  c.set(11, hy + 4, 'line_warm');
  c.hline(12, hy + 5, 4, 'line_warm');
  c.set(16, hy + 4, 'line_warm');
  extra(c);
}

/** El aro del As: de oro, con orejas de gato. */
function aceRing(c: PixelCanvas): void {
  for (const s of [-1, 1] as const) {
    const at = (x: number, y: number): P => [CX + s * x, CY + y];
    part(c, (p) => paint(p, triangle(at(10.5, -12.5), at(3, -9), at(10.5, -3)), { ramp: GOLD }));
  }
  part(c, (p) => p.ellipse(CX, CY + 0.5, 11, 11, 'gold_2'));
  c.ellipse(CX - 0.3, CY + 0.2, 10.4, 10.4, 'gold_3');
  c.ellipse(CX, CY + 0.5, 9, 9, 'gold_1');
  c.ellipse(CX, CY + 0.5, 8.3, 8.3, 'white');
}

function face(rank: string, suit: Suit): Rows {
  return drawn(sprite.w, sprite.h, (c) => {
    paper(c);
    if (rank === 'J' || rank === 'Q' || rank === 'K') {
      rays(c);
      portrait(c, PORTRAITS[rank]);
    } else if (rank === 'A') {
      aceRing(c);
      bigSuit(c, suit, CX, CY + 0.5, 13);
    } else {
      bigSuit(c, suit, CX, CY - 1, 18);
      stamp(c, SMALL[suit], W - 7, H - 7, inkOf(suit).base, true);
    }
    heading(c, rank, suit);
  });
}

// ---- El dorso y la vuelta -----------------------------------------------------------------------------

function backPattern(c: PixelCanvas, x0: number, w: number, cat: boolean): void {
  c.rect(x0 + 2, 2, w - 4, H - 4, 'gold_2');
  c.hline(x0 + 2, 2, w - 4, 'gold_3');
  c.vline(x0 + 2, 2, H - 4, 'gold_3');
  const [cx, cy] = [x0 + w / 2, H / 2];
  for (let y = 3; y < H - 3; y++)
    for (let x = x0 + 3; x < x0 + w - 3; x++) {
      const a = (Math.atan2(y + 0.5 - cy, x + 0.5 - cx) / Math.PI) * 10 + 20.5;
      c.set(x, y, Math.floor(a) % 2 === 0 ? 'velvet_1' : 'velvet_2');
    }
  if (!cat) return;
  // Un filete interior y la cabeza de gato de oro, con su sombra.
  c.rect(x0 + 4, 4, w - 8, 1, 'gold_1');
  c.rect(x0 + 4, H - 5, w - 8, 1, 'gold_1');
  c.rect(x0 + 4, 4, 1, H - 8, 'gold_1');
  c.rect(x0 + w - 5, 4, 1, H - 8, 'gold_1');
  const at = [Math.floor(cx - 8.5), Math.floor(cy - 7)] as const;
  stamp(c, CAT_STAMP, at[0] + 1, at[1] + 1, 'velvet_0');
  stamp(c, CAT_STAMP, at[0], at[1], 'gold_3');
  stamp(c, CAT_STAMP.slice(0, 5), at[0], at[1], 'gold_4');
}

/** El dorso o el frente, angostos, centrados. */
function narrow(showBack: boolean): Rows {
  const w = 18;
  const x0 = (W - w) / 2;
  return drawn(sprite.w, sprite.h, (c) => {
    paper(c, x0, w);
    if (showBack) backPattern(c, x0, w, false);
  });
}

const faces: [string, Rows][] = SUITS.flatMap((suit, s) =>
  RANKS.map((rank, r): [string, Rows] => [`c${s * 13 + r}`, face(rank, suit)]),
);

export const CARD_BIG_SPRITES: readonly SpriteDef[] = [
  canvasSprite('card_big', [sprite.w, sprite.h], {
    back: still(
      drawn(sprite.w, sprite.h, (c) => {
        paper(c);
        backPattern(c, 0, W, true);
      }),
    ),
    f0: still(narrow(true)),
    f1: still(
      drawn(sprite.w, sprite.h, (c) => {
        const x = W / 2 - 1;
        c.rect(x, 0, 3, H, 'ink');
        c.vline(x + 1, 1, H - 2, 'cream');
        c.vline(x + 3, 2, H - 2, 'felt_1');
      }),
    ),
    f2: still(narrow(false)),
    ...Object.fromEntries(faces.map(([state, rows]) => [state, still(rows)])),
  }),
];
