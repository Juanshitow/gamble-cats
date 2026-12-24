/**
 * Medidas de la mesa de Ruleta (la más grande del casino). Las comparten el dibujo (art/backgrounds/rouletteTable.ts), la
 * ventana que la anima (src/minigames/rouletteModal.ts) y las cuentas del giro (src/fx/rouletteSpin.ts).
 * Coordenadas dentro de la mesa.
 *
 * La rueda se ve desde arriba. No se puede rotar el dibujo (rompería los píxeles), así que
 * `npm run art` la dibuja girada en ROULETTE_FRAMES fotogramas: media casilla por fotograma.
 */
import { bulbsAround } from './bulbPath.ts';
import type { Point } from './casinoLayout.ts';

/** La mesa: baranda de `rim` px y esquinas de radio `r`. Ocupa casi toda la pantalla. */
export const ROULETTE_TABLE = { w: 516, h: 284, rim: 10, r: 20 } as const;

/** La rueda y el cuenco fijo que la rodea (radios desde su centro). */
export const ROULETTE_GEOM = {
  /** Centro dentro de la mesa. */
  cx: 258,
  cy: 89,
  /** La parte que gira: todo lo que entra en este radio. */
  spin: 61,
  /** El anillo de colores de afuera y el fondo de las casillas, donde cae la bola. */
  ringInner: 53,
  floorInner: 43,
  /** El cono del medio, con su cruz dorada. */
  cone: 40,
  /** La pista por donde corre la bola antes de caer, y el borde de madera. */
  trackOuter: 71,
  bowl: 76,
  /** Por dónde pasa el centro de la bola: corriendo en la pista y quieta en su casilla. */
  ballTrack: 66,
  ballRest: 48,
} as const;
/** El lado de la bola (px). */
export const ROULETTE_BALL = 7;
/** El dibujo de cada ficha del tapete según su valor, de la más chica a la más grande. */
export const ROULETTE_CHIP_STATES = ['c0', 'c1', 'c2', 'c3'] as const;

/** Fotogramas por casilla y en total (37 casillas). */
export const ROULETTE_STEPS_PER_POCKET = 2;
export const ROULETTE_POCKET_COUNT = 37;
export const ROULETTE_FRAMES = ROULETTE_POCKET_COUNT * ROULETTE_STEPS_PER_POCKET;
/** Cada fotograma es un cuadrado de este lado; la hoja los pone en filas de ROULETTE_SHEET_COLS. */
export const ROULETTE_FRAME_SIZE = ROULETTE_GEOM.spin * 2 + 2;
export const ROULETTE_SHEET_COLS = 10;
export const ROULETTE_SHEET_ROWS = Math.ceil(ROULETTE_FRAMES / ROULETTE_SHEET_COLS);

/** Esquina del fotograma `f` en la hoja. */
export function rouletteFrameAt(f: number): Point {
  return {
    x: (f % ROULETTE_SHEET_COLS) * ROULETTE_FRAME_SIZE,
    y: Math.floor(f / ROULETTE_SHEET_COLS) * ROULETTE_FRAME_SIZE,
  };
}

/** Ángulo de una casilla (radianes). */
export const POCKET_ANGLE = (Math.PI * 2) / ROULETTE_POCKET_COUNT;

/**
 * Hacia dónde mira el centro de la casilla `pocket` (índice en ROULETTE_WHEEL) con la rueda girada
 * `step` medias casillas. Ángulo de pantalla (0 = derecha, creciendo en el sentido del reloj): con
 * `step` 0 el 0 verde queda arriba.
 */
export function pocketAngle(pocket: number, step: number): number {
  return -Math.PI / 2 + (pocket + step / ROULETTE_STEPS_PER_POCKET) * POCKET_ANGLE;
}

/** El fotograma con el que la casilla `pocket` queda arriba, justo debajo del marcador. */
export function frameWithPocketOnTop(pocket: number): number {
  const f = -pocket * ROULETTE_STEPS_PER_POCKET;
  return ((f % ROULETTE_FRAMES) + ROULETTE_FRAMES) % ROULETTE_FRAMES;
}

/** Los rombos de la pista (desvían la bola en una ruleta de verdad): ángulos de pantalla. */
export const ROULETTE_DIAMONDS: readonly number[] = Array.from(
  { length: 8 },
  (_, i) => ((i + 0.5) / 8) * Math.PI * 2,
);

// ---- Tapete ----------------------------------------------------------------------------------------
/**
 * El tapete debajo de la rueda: el 0 a la izquierda, los números en 3 filas de 12 columnas (3, 6, 9…
 * arriba; 1, 4, 7… abajo), las columnas ("2 a 1") al final de cada fila, las docenas y, abajo,
 * Par · Rojo · Negro · Impar.
 */
export const ROULETTE_FELT = {
  x: 22,
  y: 172,
  zeroW: 30,
  cellW: 34,
  cellH: 20,
  rows: 3,
  cols: 12,
  /** Ancho de las casillas de las columnas. */
  columnW: 34,
  /** Alto de la fila de las docenas y de la de afuera. */
  bandH: 18,
} as const;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const NUMBERS_X = ROULETTE_FELT.x + ROULETTE_FELT.zeroW;
const NUMBERS_H = ROULETTE_FELT.cellH * ROULETTE_FELT.rows;
const NUMBERS_W = ROULETTE_FELT.cellW * ROULETTE_FELT.cols;

/** La casilla del número `n` (0–36) en el tapete. */
export function numberCell(n: number): Rect {
  const { x, y, zeroW, cellW, cellH, rows } = ROULETTE_FELT;
  if (n === 0) return { x, y, w: zeroW, h: NUMBERS_H };
  const col = Math.ceil(n / rows) - 1;
  const row = rows - 1 - ((n - 1) % rows);
  return { x: NUMBERS_X + col * cellW, y: y + row * cellH, w: cellW, h: cellH };
}

/** La casilla de la columna `c` (1–3): la 3 va arriba, como su fila (3, 6, 9…). */
export function columnCell(c: number): Rect {
  const { y, cellH, rows, columnW } = ROULETTE_FELT;
  return { x: NUMBERS_X + NUMBERS_W, y: y + (rows - c) * cellH, w: columnW, h: cellH };
}

/** El ancho de todo el tapete (del 0 a las columnas). */
export const FELT_W = ROULETTE_FELT.zeroW + NUMBERS_W + ROULETTE_FELT.columnW;
/** El alto de todo el tapete (los números, las docenas y las de afuera). */
export const FELT_H = NUMBERS_H + ROULETTE_FELT.bandH * 2;

/** La casilla de la docena `d` (1–3). */
export function dozenCell(d: number): Rect {
  const w = NUMBERS_W / 3;
  return { x: NUMBERS_X + (d - 1) * w, y: ROULETTE_FELT.y + NUMBERS_H, w, h: ROULETTE_FELT.bandH };
}

/** Las apuestas de afuera, de izquierda a derecha. */
export const OUTSIDE_BETS = ['even', 'red', 'black', 'odd'] as const;
export type OutsideBet = (typeof OUTSIDE_BETS)[number];

export function outsideCell(kind: OutsideBet): Rect {
  const w = NUMBERS_W / OUTSIDE_BETS.length;
  const i = OUTSIDE_BETS.indexOf(kind);
  const { y, bandH } = ROULETTE_FELT;
  return { x: NUMBERS_X + i * w, y: y + NUMBERS_H + bandH, w, h: bandH };
}

/** El marcador del número que salió, a la derecha de la rueda. */
export const ROULETTE_BOARD = { x: 388, y: 24, w: 64, h: 48 } as const;
/** Debajo del marcador, el cartel del premio (su centro). */
export const ROULETTE_PRIZE: Point = { x: 420, y: 122 };

/**
 * La Gata Ruleta de crupier, echada en el paño a la izquierda de la rueda, con una pata en el aro (esquina de
 * arriba a la izquierda del sprite). La cola va aparte, así se mece siempre.
 */
export const ROULETTE_DEALER: Point = { x: 12, y: 12 };
/** Lo que mide el sprite de la gata (art/sprites/rouletteDealer.ts). */
export const ROULETTE_DEALER_SIZE = { w: 190, h: 158 } as const;
/** La cola: su esquina dentro del sprite de la gata y lo que mide. */
export const ROULETTE_TAIL = { x: 0, y: 112, w: 84, h: 46 } as const;

/**
 * Las pilas de fichas de la casa, entre las patas de la gata: el centro de abajo de cada una, de la ficha más
 * chica a la más grande (primero las de atrás). Cada ficha sube `step` px sobre la de abajo.
 */
export const ROULETTE_PILE = { w: 19, h: 13, step: 4, max: 5 } as const;
export const ROULETTE_PILES: readonly Point[] = [
  { x: 176, y: 150 },
  { x: 194, y: 152 },
  { x: 184, y: 165 },
  { x: 203, y: 166 },
];

/**
 * La caja de fichas de la casa, en la mesa de Blackjack (esquina de arriba a la izquierda). `wall`: alto del
 * fondo (el frente empieza ahí). `slots`: el centro de cada compartimento, de la ficha más chica a la
 * más grande. `base`: dónde apoya la ficha de abajo de cada pila. `max`: cuántas entran en una pila.
 */
export const ROULETTE_TRAY = {
  x: 132,
  y: 102,
  w: 64,
  h: 18,
  wall: 8,
  slots: [10, 24, 39, 53],
  base: 11,
  max: 8,
} as const;

/** Las pilas de fichas: cada ficha sube `step` px sobre la de abajo. */
export const ROULETTE_STACK = { w: 11, h: 7, step: 2 } as const;

/** El foco que ilumina la rueda: un halo de luz en el tapete alrededor del cuenco. */
export const ROULETTE_SPOT = { r: 96 } as const;

/** Las bombitas de la baranda, en orden alrededor (como las de los Dados). */
export const ROULETTE_BULBS: readonly Point[] = bulbsAround(
  ROULETTE_TABLE.w,
  ROULETTE_TABLE.h,
  ROULETTE_TABLE.r,
  92,
);
