/**
 * Medidas de la mesa de Dados grande. Las comparten el dibujo (art/backgrounds/diceTable.ts), sus
 * piezas (art/sprites/dice.ts) y la ventana que la anima (src/minigames/diceModal.ts).
 * Coordenadas dentro de la mesa.
 */
import { bulbsAround } from './bulbPath.ts';
import type { Point } from './casinoLayout.ts';

/** `topH`: hasta dónde llega el tapete con su baranda; debajo está el frente, con la escalera. */
export const DICE_TABLE = { w: 244, h: 178, topH: 148, rim: 12, r: 22 } as const;

/** Los dados: cubos de `edge` px dibujados en un cuadro de `size` (entra girando en cualquier ángulo). */
export const DIE = { size: 44, edge: 24 } as const;
export const DIE_SHADOW = { w: 32, h: 12 } as const;

/** Cada mitad del tapete: dónde quedan los dos dados, el nombre y la suma. */
export const DICE_SIDES = {
  house: { y: 39, dice: [98, 138], label: 43, sum: 197 },
  you: { y: 107, dice: [98, 138], label: 43, sum: 197 },
} as const;
export type DiceSide = keyof typeof DICE_SIDES;
/** El recuadro de cada suma. */
export const DICE_SUM_BOX = { w: 40, h: 32 } as const;

/** Lo que está en juego, en el medio del tapete. */
export const DICE_POT = { x: 58, y: 64, w: 128, h: 20 } as const;

/** La escalera de premios en el frente: un escalón por pago (×2 … ×64). */
export const DICE_STEP = { w: 34, h: 18, gap: 3, y: 162 } as const;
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
  48,
);
