/**
 * Arcoíris que cicla: lo usan el Cósmico (título, aura del huevo, rayos) y la variante holográfica.
 * Nada de mezclas de color: salta de un color de la paleta al siguiente.
 */
import { paletteInt, type PaletteName } from '../../art/palette';

export const RAINBOW: readonly PaletteName[] = [
  'rare_mythic',
  'neon_orange',
  'gold_3',
  'rare_uncommon',
  'rare_special',
  'rare_epic',
];

/** Cada cuánto se pasa al color siguiente. */
export const RAINBOW_STEP_MS = 120;

/** Color número `step` del ciclo (como entero, para `setTint`). */
export function rainbowInt(step: number): number {
  const n = RAINBOW.length;
  return paletteInt(RAINBOW[((step % n) + n) % n] as PaletteName);
}

/** Todos los colores del ciclo como enteros (para partículas de colores al azar). */
export function rainbowInts(): number[] {
  return RAINBOW.map((c) => paletteInt(c));
}
