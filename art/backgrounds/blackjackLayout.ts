/**
 * Medidas de la mesa de Blackjack (516×284, casi toda la pantalla, como la de Ruleta). Las comparten
 * el dibujo (art/backgrounds/blackjackTable.ts), las piezas (art/sprites/blackjack.ts) y la ventana
 * (src/minigames/blackjackModal.ts). Coordenadas dentro de la mesa.
 *
 * La mesa es una media luna: recta del lado de la casa (arriba) y redonda del tuyo (abajo). El
 * Crupier atiende arriba, con la caja de fichas a un lado y el zapato de cartas al otro.
 */
import type { Point } from './casinoLayout.ts';

/**
 * La mesa: baranda de `rim` px y esquinas de arriba de radio `r`. El borde de abajo es un arco de
 * elipse con centro en (w / 2, `arc.cy`) y radios `arc.rx` × `arc.ry`.
 */
export const BLACKJACK_TABLE = {
  w: 516,
  h: 284,
  rim: 10,
  r: 20,
  arc: { cy: 22, rx: 300, ry: 262 },
} as const;

/** ¿El punto (x, y) cae dentro del borde de la mesa, achicado `inset` px? */
export function insideTable(x: number, y: number, inset = 0): boolean {
  const { w, h, r, arc } = BLACKJACK_TABLE;
  if (x < inset || x >= w - inset || y < inset || y >= h - inset) return false;
  // Las esquinas de arriba, redondeadas.
  const rr = r - inset;
  for (const cx of [r, w - r]) {
    const corner = cx < w / 2 ? x < cx : x >= cx;
    if (corner && y < r && Math.hypot(x + 0.5 - cx, y + 0.5 - r) > rr) return false;
  }
  if (y + 0.5 <= arc.cy) return true;
  const ex = (x + 0.5 - w / 2) / (arc.rx - inset);
  const ey = (y + 0.5 - arc.cy) / (arc.ry - inset);
  return ex * ex + ey * ey <= 1;
}

/** Una carta: lo que mide el dibujo (con su sombra de 1 px abajo y a la derecha). */
export const CARD = { w: 22, h: 30, sprite: { w: 23, h: 31 } } as const;
/** Cuánto se corre cada carta sobre la anterior. */
export const CARD_STEP = 14;

/** El Crupier, arriba al medio (esquina de arriba a la izquierda del sprite de 56×48). */
export const BLACKJACK_DEALER: Point = { x: 230, y: 6 };
export const BLACKJACK_DEALER_SIZE = { w: 56, h: 48 } as const;

/**
 * La caja de fichas de la casa, a la izquierda del Crupier (la misma de la Ruleta: art/sprites/roulette.ts).
 * `slots`: el centro de cada compartimento; `base`: dónde apoya la ficha de abajo; `max`: cuántas entran.
 */
export const BLACKJACK_TRAY = {
  x: 148,
  y: 30,
  w: 64,
  h: 18,
  wall: 8,
  slots: [10, 24, 39, 53],
  base: 11,
  max: 8,
} as const;

/** El zapato de cartas, a la derecha del Crupier. Las cartas salen por `mouth`. */
export const BLACKJACK_SHOE = { x: 300, y: 22, w: 44, h: 30, mouth: { x: 304, y: 36 } } as const;

/** Donde van las cartas usadas, a la derecha del zapato (`x`, `y`: esquina; `top`: arriba de la pila). */
export const BLACKJACK_DISCARD = { x: 356, y: 22, w: 30, h: 30, top: { x: 371, y: 30 } } as const;

/** Las cartas de la casa y las tuyas: centro de la fila y borde de arriba. */
export const DEALER_CARDS: Point = { x: 258, y: 62 };
export const PLAYER_CARDS: Point = { x: 258, y: 146 };

/** Los textos del tapete (los escribe el juego, en curva): centro y cuánto bajan a los costados. */
export const FELT_LINES = {
  pays: { x: 258, y: 108 },
  rule: { x: 258, y: 121 },
  curve: 900,
} as const;

/** El círculo de la apuesta (centro y radios) y donde va la pila de lo que pongas al doblar. */
export const BET_CIRCLE = { x: 258, y: 204, rx: 21, ry: 13 } as const;
export const DOUBLE_STACK: Point = { x: 288, y: 208 };

/** Los botones de la mano (PEDIR, PLANTARSE, DOBLAR), sobre el tapete: centro de cada uno. */
export const HAND_BUTTONS = { y: 246, w: 74, h: 22, xs: [176, 258, 340] } as const;

/** Tus fichas, a la izquierda (el centro de abajo de cada pila): suben y bajan con tu dinero. */
export const BLACKJACK_PURSE = {
  slots: [
    { x: 46, y: 168 },
    { x: 60, y: 171 },
    { x: 74, y: 168 },
    { x: 88, y: 171 },
  ],
  max: 8,
} as const;

/** El cartel del premio (su centro), a la derecha de tus cartas. */
export const BLACKJACK_PRIZE: Point = { x: 420, y: 170 };

/** El foco de la mesa: un halo de luz en el tapete, sobre las cartas. */
export const BLACKJACK_SPOT = { x: 258, y: 146, rx: 196, ry: 116 } as const;

/** Las bombitas de la baranda, en orden: a lo largo de la recta de arriba, los costados y el arco. */
export function blackjackBulbs(count: number): Point[] {
  const { w, rim } = BLACKJACK_TABLE;
  const inset = rim / 2;
  // Recorre el borde a medio camino de la baranda con pasos chiquitos y reparte por largo.
  const path: Point[] = [];
  for (let x = 24; x <= w - 24; x += 2) path.push({ x, y: inset });
  const { arc } = BLACKJACK_TABLE;
  const rx = arc.rx - inset;
  const ry = arc.ry - inset;
  // Los costados bajan rectos hasta donde empieza el arco, y el arco va de la derecha a la izquierda.
  const startY = inset + 12;
  const a0 = Math.asin(Math.min(1, (w / 2 - inset) / rx));
  const meetY = arc.cy + Math.cos(a0) * ry;
  for (let y = startY; y < meetY; y += 2) path.push({ x: w - inset, y });
  for (let i = 0; i <= 400; i++) {
    const a = a0 - (i / 400) * a0 * 2;
    path.push({ x: w / 2 + Math.sin(a) * rx, y: arc.cy + Math.cos(a) * ry });
  }
  for (let y = meetY; y >= startY; y -= 2) path.push({ x: inset, y });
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
