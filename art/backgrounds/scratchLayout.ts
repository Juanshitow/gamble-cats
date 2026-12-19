/**
 * Medidas de la tarjeta de Rasca y Gana. Las comparten el dibujo (art/backgrounds/scratchCard.ts) y
 * la ventana que la anima (src/minigames/scratchModal.ts). Coordenadas dentro de la tarjeta.
 */
export const SCRATCH_CARD = { w: 160, h: 196 } as const;
/** Banda de terciopelo del título. */
export const SCRATCH_HEADER = { y: 9, h: 26 } as const;
/** Grilla de 3×3: cada casilla mide `cell` y entre ellas hay `gap`. */
export const SCRATCH_GRID = { x: 16, y: 43, cell: 40, gap: 4, cols: 3 } as const;
/** Línea de abajo (la pista o el resultado): centro del texto. */
export const SCRATCH_FOOTER_Y = 181;

/** Esquina de arriba a la izquierda de la casilla `i` (0–8). */
export function scratchCell(i: number): { x: number; y: number } {
  const { x, y, cell, gap, cols } = SCRATCH_GRID;
  return { x: x + (i % cols) * (cell + gap), y: y + Math.floor(i / cols) * (cell + gap) };
}
