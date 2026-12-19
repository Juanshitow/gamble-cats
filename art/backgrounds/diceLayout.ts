/**
 * Medidas de la mesa de Dados grande. Las comparten el dibujo (art/backgrounds/diceTable.ts), sus
 * piezas (art/sprites/dice.ts) y la ventana que la anima (src/minigames/diceModal.ts).
 * Coordenadas dentro de la mesa.
 */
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
export const DICE_BULBS: readonly Point[] = (() => {
  const inset = 6;
  const w = DICE_TABLE.w - inset * 2;
  const h = DICE_TABLE.topH - inset * 2;
  const r = DICE_TABLE.r - inset + 2;
  const arc = (Math.PI / 2) * r;
  const sides = [w - r * 2, h - r * 2, w - r * 2, h - r * 2];
  const total = sides.reduce((a, b) => a + b, 0) + arc * 4;
  const count = 48;
  // Recorre el borde (recto, esquina, recto…) y deja una bombita cada total / count.
  const at = (d: number): Point => {
    let left = d;
    const corners: [number, number, number][] = [
      [w - r, r, -90],
      [w - r, h - r, 0],
      [r, h - r, 90],
      [r, r, 180],
    ];
    const starts: Point[] = [
      { x: r, y: 0 },
      { x: w, y: r },
      { x: w - r, y: h },
      { x: 0, y: h - r },
    ];
    const dirs: [number, number][] = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ];
    for (let i = 0; i < 4; i++) {
      const side = sides[i] ?? 0;
      const [dx, dy] = dirs[i] ?? [0, 0];
      const from = starts[i] ?? { x: 0, y: 0 };
      if (left < side) return { x: from.x + dx * left, y: from.y + dy * left };
      left -= side;
      const [cx, cy, deg] = corners[i] ?? [0, 0, 0];
      if (left < arc) {
        const a = ((deg + (left / arc) * 90) * Math.PI) / 180;
        return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
      }
      left -= arc;
    }
    return starts[0] ?? { x: 0, y: 0 };
  };
  return Array.from({ length: count }, (_, i) => {
    const p = at((i * total) / count);
    return { x: Math.round(inset + p.x - 2), y: Math.round(inset + p.y - 2) };
  });
})();
