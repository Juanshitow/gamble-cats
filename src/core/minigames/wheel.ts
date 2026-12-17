/**
 * Rueda de la Fortuna (docs/GDD.md §6): gratis, sin apuesta. Reglas puras: tirar una casilla y
 * mostrar las probabilidades reales (diseño responsable). El premio lo aplica core/game.ts.
 */
import { WHEEL_SLICES } from '../../data/events.ts';
import type { Rng } from '../rng.ts';

/** Índice de la casilla que sale (en `WHEEL_SLICES`). */
export function rollWheel(rng: Rng): number {
  return rng.weighted(WHEEL_SLICES.map((s) => s.weight));
}

export interface WheelSliceInfo {
  id: string;
  /** Probabilidad (0–1). */
  chance: number;
  /** Dónde empieza y termina la casilla, en vueltas (0–1) en sentido horario desde arriba. */
  start: number;
  end: number;
}

/** Las casillas con su probabilidad y su lugar: cada una ocupa lo mismo que su probabilidad. */
export function wheelLayout(): WheelSliceInfo[] {
  const total = WHEEL_SLICES.reduce((sum, s) => sum + s.weight, 0);
  let at = 0;
  return WHEEL_SLICES.map((s) => {
    const chance = s.weight / total;
    const info = { id: s.id, chance, start: at, end: at + chance };
    at += chance;
    return info;
  });
}
