/**
 * Medidas de la mesa de Blackjack (516×284, casi toda la pantalla, como la de Ruleta). Las comparten
 * el dibujo (art/backgrounds/blackjackTable.ts), el Crupier (art/sprites/blackjackDealer.ts) y la
 * ventana (src/minigames/blackjackModal.ts). Coordenadas dentro de la mesa.
 *
 * Se ve en primera persona, como sentado a la mesa: arriba, el salón (techo con araña, pared de
 * terciopelo, columnas con apliques y cortinas) y el Crupier grande, sentado frente a ti; abajo, la
 * mesa de media luna, recta del lado de la casa y redonda del tuyo, con su baranda de madera.
 */
import type { Point } from './casinoLayout.ts';

/** El marco de la ventana: baranda de `rim` px y esquinas de radio `r`. */
export const BLACKJACK_TABLE = { w: 516, h: 284, rim: 10, r: 20 } as const;

/**
 * La mesa vista desde tu silla: el borde de la casa es la recta `edge` (a la altura de la cintura del
 * Crupier) y el tuyo, un arco de elipse con centro en (`cx`, `edge`) y radios `rx` × `ry` (el adentro
 * de la baranda, que mide `rail` px).
 */
export const BLACKJACK_FELT = { edge: 146, cx: 258, rx: 236, ry: 118, rail: 13 } as const;

/** ¿El punto (x, y) cae sobre el tapete, achicado `inset` px? */
export function insideTable(x: number, y: number, inset = 0): boolean {
  const { edge, cx, rx, ry } = BLACKJACK_FELT;
  if (y + 0.5 < edge + inset) return false;
  const ex = (x + 0.5 - cx) / (rx - inset);
  const ey = (y + 0.5 - edge) / (ry - inset);
  return ex * ex + ey * ey <= 1;
}

/**
 * Un tamaño de carta: su sprite, lo que mide el dibujo (y con su sombra de 1 px abajo y a la derecha), cuánto se corre
 * cada carta sobre la anterior y el ancho máximo de una mano (con muchas cartas, se pisan más).
 */
export interface CardSize {
  id: 'card' | 'card_big';
  w: number;
  h: number;
  step: number;
  hand: number;
  sprite: { w: number; h: number };
}
/** Las cartas de la casa: están del otro lado de la mesa. */
export const CARD: CardSize = {
  id: 'card',
  w: 22,
  h: 30,
  step: 14,
  hand: 200,
  sprite: { w: 23, h: 31 },
};
/** Las tuyas, más grandes: las tienes enfrente. */
export const CARD_BIG: CardSize = {
  id: 'card_big',
  w: 28,
  h: 40,
  step: 22,
  hand: 96,
  sprite: { w: 29, h: 41 },
};

/**
 * El Crupier, sentado frente a ti (esquina de arriba a la izquierda del sprite). `table`: en qué fila
 * del sprite cae el borde de la mesa (de ahí para abajo solo asoman los brazos).
 */
export const BLACKJACK_DEALER: Point = { x: 158, y: 24 };
export const BLACKJACK_DEALER_SIZE = {
  w: 200,
  h: 164,
  table: BLACKJACK_FELT.edge - 24,
} as const;

/**
 * El berrinche del Crupier cuando el Blackjack es tuyo (ms): se queda helado, frunce el ceño, da `slams` golpes con las dos
 * patas y `drums` más rápidos, de a una. Lo comparten el dibujo y el juego, para que la mesa tiemble justo en cada golpe.
 */
export const DEALER_TANTRUM = {
  freeze: 520,
  frown: 300,
  up: 170,
  down: 170,
  slams: 2,
  drum: 120,
  drums: 6,
} as const;
/** Cuándo cae cada golpe, desde que empieza, y si es de los fuertes (con las dos patas). */
export const TANTRUM_HITS: readonly { at: number; slam: boolean }[] = (() => {
  const { freeze, frown, up, down, slams, drum, drums } = DEALER_TANTRUM;
  const start = freeze + frown;
  return [
    ...Array.from({ length: slams }, (_, i) => ({ at: start + up + i * (up + down), slam: true })),
    ...Array.from({ length: drums }, (_, i) => ({
      at: start + slams * (up + down) + i * drum,
      slam: false,
    })),
  ];
})();
/** Su festejo cuando el Blackjack es de la casa (ms): se agacha, da `hops` saltitos y `claps` aplausos. */
export const DEALER_PARTY = {
  gasp: 260,
  hop: 160,
  land: 130,
  hops: 5,
  clap: 110,
  claps: 4,
} as const;

/**
 * La caja de fichas de la casa, delante del Crupier (la misma de la Ruleta: art/sprites/roulette.ts).
 * `slots`: el centro de cada compartimento; `base`: dónde apoya la ficha de abajo; `max`: cuántas entran.
 */
export const BLACKJACK_TRAY = {
  x: 226,
  y: 146,
  w: 64,
  h: 18,
  wall: 8,
  slots: [10, 24, 39, 53],
  base: 11,
  max: 8,
} as const;

/** El zapato de cartas, a la izquierda del Crupier (a tu derecha). Las cartas salen por `mouth`. */
export const BLACKJACK_SHOE = { x: 326, y: 116, w: 54, h: 34, mouth: { x: 330, y: 146 } } as const;

/** Donde van las cartas usadas, a tu izquierda (`x`, `y`: esquina; `top`: arriba de la pila). */
export const BLACKJACK_DISCARD = { x: 138, y: 116, w: 42, h: 34, top: { x: 160, y: 124 } } as const;

/** Las cartas de la casa y las tuyas: centro de la fila y borde de arriba. */
export const DEALER_CARDS: Point = { x: 258, y: 164 };
export const PLAYER_CARDS: Point = { x: 186, y: 214 };

/**
 * Los textos del tapete (los escribe el juego, en curva): centro y cuánto suben a los costados. Las
 * dos líneas doradas que los encierran están dibujadas en `lines` (a `half` px del centro).
 */
export const FELT_LINES = {
  pays: { x: 258, y: 202 },
  rule: { x: 258, y: 213 },
  curve: 900,
  lines: [197, 221],
  half: 118,
} as const;

/** El círculo de la apuesta (centro y radios, achatado por la perspectiva) y la pila de doblar. */
export const BET_CIRCLE = { x: 258, y: 242, rx: 21, ry: 9 } as const;
export const DOUBLE_STACK: Point = { x: 292, y: 247 };

/** Los botones de la mano (PEDIR, PLANTARSE, DOBLAR), sobre la baranda: centro de cada uno. */
export const HAND_BUTTONS = { y: 266, w: 74, h: 20, xs: [176, 258, 340] } as const;

/**
 * Tus fichas, a la izquierda, en fila siguiendo la baranda (el centro de abajo de cada pila): suben y bajan con tu
 * dinero. Son las fichas grandes de la Ruleta (`ROULETTE_PILE`).
 */
export const BLACKJACK_PURSE = {
  slots: [
    { x: 64, y: 183 },
    { x: 83, y: 189 },
    { x: 102, y: 193 },
    { x: 121, y: 196 },
  ],
  max: 6,
} as const;

/** El cartel del premio (su centro), a la derecha, sobre el tapete. */
export const BLACKJACK_PRIZE: Point = { x: 422, y: 196 };

/** El foco que baja del techo sobre el Crupier y la mesa: ahí flota el polvito. */
export const BLACKJACK_SPOT = { x: 258, y: 118, rx: 150, ry: 74 } as const;

/** Las bombitas del marco, en orden alrededor (como las de la Ruleta). */
export function blackjackBulbs(count: number): Point[] {
  const { w, h, r } = BLACKJACK_TABLE;
  const inset = 5;
  const path: Point[] = [];
  const iw = w - inset * 2;
  const ih = h - inset * 2;
  const rr = r - inset;
  // El rectángulo redondeado, recorrido a pasos chiquitos; después se reparte por largo.
  for (let i = 0; i <= 1600; i++) {
    const t = (i / 1600) * 2 * (iw + ih);
    let x: number;
    let y: number;
    if (t < iw) [x, y] = [t, 0];
    else if (t < iw + ih) [x, y] = [iw, t - iw];
    else if (t < 2 * iw + ih) [x, y] = [iw - (t - iw - ih), ih];
    else [x, y] = [0, ih - (t - 2 * iw - ih)];
    // Las esquinas: lo que cae afuera del arco se lleva al arco.
    const cx = Math.min(Math.max(x, rr), iw - rr);
    const cy = Math.min(Math.max(y, rr), ih - rr);
    const d = Math.hypot(x - cx, y - cy);
    if (d > 0) [x, y] = [cx + ((x - cx) / d) * rr, cy + ((y - cy) / d) * rr];
    path.push({ x: x + inset, y: y + inset });
  }
  const lengths = [0];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1] ?? { x: 0, y: 0 };
    const b = path[i] ?? a;
    lengths.push((lengths[i - 1] ?? 0) + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = lengths[lengths.length - 1] ?? 1;
  return Array.from({ length: count }, (_, k) => {
    const d = (k * total) / count;
    let i = lengths.findIndex((l) => l >= d);
    if (i < 0) i = path.length - 1;
    const p = path[i] ?? { x: 0, y: 0 };
    return { x: Math.round(p.x - 2), y: Math.round(p.y - 2) };
  });
}

/** Las bombitas de la mesa grande. */
export const BLACKJACK_BULBS: readonly Point[] = blackjackBulbs(96);
