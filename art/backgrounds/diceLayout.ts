/**
 * Medidas de la mesa de Dados grande. Las comparten el dibujo (art/backgrounds/diceTable.ts), sus
 * piezas (art/sprites/dice.ts) y la ventana que la anima (src/minigames/diceModal.ts).
 * Coordenadas dentro de la mesa.
 */
import { bulbsAround } from './bulbPath.ts';
import type { Point } from './casinoLayout.ts';

/**
 * `topH`: hasta dónde llega el tapete con su baranda; debajo está el frente, con la escalera. Ocupa casi
 * toda la pantalla, como la Ruleta: los dados son los protagonistas.
 */
export const DICE_TABLE = { w: 512, h: 236, topH: 196, rim: 12, r: 22 } as const;

/**
 * Los dados: cubos de `edge` px dibujados en un cuadro de `size` (entra girando en cualquier ángulo).
 * `base`: cuánto más abajo del centro apoyan en el paño (ahí va la sombra).
 */
export const DIE = { size: 94, edge: 52, base: 30 } as const;
export const DIE_SHADOW = { w: 68, h: 20 } as const;

/** Las dos mitades del tapete, la casa a la izquierda y tú a la derecha: su centro y sus dos dados. */
export const DICE_SIDES = {
  house: { x: 134, dice: [88, 180] },
  you: { x: 378, dice: [332, 424] },
} as const;
export type DiceSide = keyof typeof DICE_SIDES;
/** De arriba a abajo, en cada mitad: el nombre, el centro de los dados y la suma. */
export const DICE_ROWS = { name: 25, dice: 84, sum: 158 } as const;
/** El marco donde caen los dados y el recuadro de cada suma. */
export const DICE_RING = { w: 200, h: 96 } as const;
export const DICE_SUM_BOX = { w: 58, h: 36 } as const;

/** Lo que está en juego, en el medio del tapete, entre las dos sumas. */
export const DICE_POT = { x: 172, y: 144, w: 168, h: 28 } as const;

/** La escalera de premios en el frente: un escalón por pago (×2 … ×64), con su probabilidad. */
export const DICE_STEP = { w: 76, h: 26, gap: 4, y: 215 } as const;
/** Centro x del escalón `i` (0 = ganar la primera tirada). */
export function diceStepX(i: number, count: number): number {
  const pitch = DICE_STEP.w + DICE_STEP.gap;
  return Math.round(DICE_TABLE.w / 2 + (i - (count - 1) / 2) * pitch);
}

/** Las bombitas de la baranda (esquina de cada una), en orden alrededor: así "corren". */
export const DICE_BULBS: readonly Point[] = bulbsAround(
  DICE_TABLE.w,
  DICE_TABLE.topH,
  DICE_TABLE.r,
  88,
);
