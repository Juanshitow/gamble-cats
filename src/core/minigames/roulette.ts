/**
 * Ruleta europea (docs/GDD.md §8): 37 casillas, del 0 verde al 36. Se apuesta a una sola cosa por
 * tirada: rojo o negro, par o impar, una docena o un número. Con el 0 pierden todas menos la del 0.
 *
 * Las probabilidades salen de contar los números que ganan, no de una tabla aparte: cada apuesta
 * paga 36 por cada 37 casillas, así que todas devuelven lo mismo a la larga (36/37 = 97,30%).
 */
import {
  ROULETTE_PAYS,
  ROULETTE_RED,
  ROULETTE_WHEEL,
  type RouletteBet,
} from '../../data/minigames.ts';
import type { Rng } from '../rng.ts';

export const ROULETTE_POCKETS = ROULETTE_WHEEL.length;
/** El número más alto del tapete. */
export const ROULETTE_MAX = ROULETTE_POCKETS - 1;

export type RouletteColor = 'green' | 'red' | 'black';

const RED = new Set(ROULETTE_RED);

export function rouletteColor(n: number): RouletteColor {
  if (n === 0) return 'green';
  return RED.has(n) ? 'red' : 'black';
}

/** Gira la ruleta: el número donde cae la bola (todas las casillas valen lo mismo). */
export function spinRoulette(rng: Rng): number {
  return rng.int(0, ROULETTE_MAX);
}

/** Dónde está el número `n` en la rueda (índice en ROULETTE_WHEEL). */
export function roulettePocket(n: number): number {
  return ROULETTE_WHEEL.indexOf(n);
}

/** ¿La apuesta gana si sale `n`? */
export function rouletteWins(bet: RouletteBet, n: number): boolean {
  switch (bet.kind) {
    case 'red':
    case 'black':
      return rouletteColor(n) === bet.kind;
    case 'even':
      return n !== 0 && n % 2 === 0;
    case 'odd':
      return n % 2 === 1;
    case 'dozen':
      return n !== 0 && Math.ceil(n / 12) === bet.dozen;
    case 'number':
      return n === bet.number;
  }
}

/** Lo que paga acertar: la apuesta × esto. */
export function rouletteMult(bet: RouletteBet): number {
  return ROULETTE_PAYS[bet.kind];
}

/** Lo que paga si sale `n` (0 si pierde). */
export function roulettePayMult(bet: RouletteBet, n: number): number {
  return rouletteWins(bet, n) ? rouletteMult(bet) : 0;
}

/** Probabilidad exacta de acertar: cuántos de los 37 números ganan. */
export function rouletteChance(bet: RouletteBet): number {
  let wins = 0;
  for (let n = 0; n <= ROULETTE_MAX; n++) if (rouletteWins(bet, n)) wins++;
  return wins / ROULETTE_POCKETS;
}

/** Lo que devuelve a la larga esa apuesta (36/37 en todas), con la propina de Crupier Amigo. */
export function rouletteRtp(bet: RouletteBet, tip = 0): number {
  return rouletteChance(bet) * rouletteMult(bet) * (1 + tip);
}

/** Una apuesta de verdad (para leer un guardado): sin docenas ni números que no existen. */
export function isRouletteBet(v: unknown): v is RouletteBet {
  if (typeof v !== 'object' || v === null) return false;
  const bet = v as Record<string, unknown>;
  switch (bet.kind) {
    case 'red':
    case 'black':
    case 'even':
    case 'odd':
      return true;
    case 'dozen':
      return bet.dozen === 1 || bet.dozen === 2 || bet.dozen === 3;
    case 'number':
      return (
        Number.isInteger(bet.number) &&
        (bet.number as number) >= 0 &&
        (bet.number as number) <= ROULETTE_MAX
      );
    default:
      return false;
  }
}

/** Dos apuestas iguales (para marcar la del tapete). */
export function sameRouletteBet(a: RouletteBet, b: RouletteBet): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'dozen' && b.kind === 'dozen') return a.dozen === b.dozen;
  if (a.kind === 'number' && b.kind === 'number') return a.number === b.number;
  return true;
}
