/**
 * Medidas de la mesa de Ruleta grande. Las comparten el dibujo (art/backgrounds/rouletteTable.ts), la
 * ventana que la anima (src/minigames/rouletteModal.ts) y las cuentas del giro (src/fx/rouletteSpin.ts).
 * Coordenadas dentro de la mesa.
 *
 * La rueda se ve desde arriba. No se puede rotar el dibujo (rompería los píxeles), así que
 * `npm run art` la dibuja girada en ROULETTE_FRAMES fotogramas: media casilla por fotograma.
 */
import { bulbsAround } from './bulbPath.ts';
import type { Point } from './casinoLayout.ts';

/** La mesa: baranda de `rim` px y esquinas de radio `r`. */
export const ROULETTE_TABLE = { w: 244, h: 200, rim: 10, r: 18 } as const;

/** La rueda y el cuenco fijo que la rodea (radios desde su centro). */
export const ROULETTE_GEOM = {
  /** Centro dentro de la mesa. */
  cx: 122,
  cy: 67,
  /** La parte que gira: todo lo que entra en este radio. */
  spin: 46,
  /** El anillo de colores de afuera y el fondo de las casillas, donde cae la bola. */
  ringInner: 40,
  floorInner: 32,
  /** El cono del medio, con su cruz dorada. */
  cone: 30,
  /** La pista por donde corre la bola antes de caer, y el borde de madera. */
  trackOuter: 53,
  bowl: 57,
  /** Por dónde pasa el centro de la bola: corriendo en la pista y quieta en su casilla. */
  ballTrack: 50,
  ballRest: 35,
} as const;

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
 * arriba; 1, 4, 7… abajo), las docenas y, al final, Par · Rojo · Negro · Impar.
 */
export const ROULETTE_FELT = {
  x: 19,
  y: 129,
  zeroW: 14,
  cellW: 16,
  cellH: 11,
  rows: 3,
  cols: 12,
  /** Alto de la fila de las docenas y de la de afuera. */
  bandH: 11,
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
export const ROULETTE_BOARD = { x: 186, y: 34, w: 46, h: 40 } as const;

/** La Gata Ruleta, sentada a la izquierda de la rueda (abajo al medio del sprite). */
export const ROULETTE_CAT: Point = { x: 38, y: 112 };

/** Las bombitas de la baranda, en orden alrededor (como las de los Dados). */
export const ROULETTE_BULBS: readonly Point[] = bulbsAround(
  ROULETTE_TABLE.w,
  ROULETTE_TABLE.h,
  ROULETTE_TABLE.r,
  52,
);
