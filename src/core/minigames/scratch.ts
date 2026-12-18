/**
 * Rasca y Gana (docs/GDD.md §8): una tarjeta de 3×3; 3 símbolos iguales dan el premio de ese símbolo.
 * Reglas puras: qué trae la tarjeta, qué paga y sus probabilidades reales.
 *
 * Primero se sortea el premio con la tabla de probabilidades y después se arma una tarjeta al azar que
 * lo muestra. No se fabrican "casi gano": los símbolos que no premian se reparten al azar.
 */
import {
  CASINO_SYMBOLS,
  SCRATCH_CELLS,
  SCRATCH_MATCH,
  SCRATCH_PRIZES,
  type CasinoSymbol,
  type ScratchPrize,
} from '../../data/minigames.ts';
import type { Rng } from '../rng.ts';

/** Probabilidad de que la tarjeta no traiga nada. */
export function scratchLoseChance(): number {
  return 1 - SCRATCH_PRIZES.reduce((sum, p) => sum + p.chance, 0);
}

/** Lo que devuelve a la larga, calculado exacto con la tabla (0,97 = 97%). */
export function scratchRtp(tip = 0): number {
  return SCRATCH_PRIZES.reduce((sum, p) => sum + p.chance * p.mult, 0) * (1 + tip);
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [items[i], items[j]] = [items[j] as T, items[i] as T];
  }
  return items;
}

/** Pesos del sorteo: cada premio y, al final, "nada". */
const WEIGHTS: readonly number[] = [...SCRATCH_PRIZES.map((p) => p.chance), scratchLoseChance()];

/** Sortea el premio de una tarjeta (`null` = nada). */
export function rollScratchPrize(rng: Rng): ScratchPrize | null {
  return SCRATCH_PRIZES[rng.weighted(WEIGHTS)] ?? null;
}

/** Una tarjeta nueva: sus 9 casillas, ya sorteadas. */
export function rollScratch(rng: Rng): CasinoSymbol[] {
  return scratchCells(rollScratchPrize(rng)?.symbol, rng);
}

/** Arma las 9 casillas de una tarjeta que trae ese premio (o ninguno). */
export function scratchCells(prize: CasinoSymbol | undefined, rng: Rng): CasinoSymbol[] {
  // Relleno: como mucho 2 de cada uno de los demás, así solo el premio llega a 3.
  const filler: CasinoSymbol[] = [];
  for (const symbol of CASINO_SYMBOLS) {
    if (symbol === prize) continue;
    for (let i = 1; i < SCRATCH_MATCH; i++) filler.push(symbol);
  }
  const winners: CasinoSymbol[] = prize ? new Array<CasinoSymbol>(SCRATCH_MATCH).fill(prize) : [];
  const rest = shuffle(filler, rng).slice(0, SCRATCH_CELLS - winners.length);
  return shuffle([...winners, ...rest], rng);
}

/** El premio de una tarjeta, o `null` si no hay 3 iguales. */
export function scratchPrize(cells: readonly CasinoSymbol[]): ScratchPrize | null {
  for (const prize of SCRATCH_PRIZES) {
    if (cells.filter((c) => c === prize.symbol).length >= SCRATCH_MATCH) return prize;
  }
  return null;
}
