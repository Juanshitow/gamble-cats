/**
 * Ruleta europea (docs/GDD.md §8): 37 casillas, del 0 verde al 36. Se reparten fichas por el tapete
 * (rojo o negro, par o impar, docenas, columnas y números) y cada pila cobra por su cuenta. Con el 0
 * pierden todas menos la del 0.
 *
 * Las probabilidades salen de contar los números que ganan, no de una tabla aparte: cada apuesta
 * paga 36 por cada 37 casillas, así que todas devuelven lo mismo a la larga (36/37 = 97,30%), y
 * repartir las fichas no cambia ese retorno.
 */
import Decimal from 'break_eternity.js';
import {
  ROULETTE_CHIPS,
  ROULETTE_CHIP_SERIES,
  ROULETTE_PAYS,
  ROULETTE_RED,
  ROULETTE_WHEEL,
  type RouletteBet,
} from '../../data/minigames.ts';
import type { Rng } from '../rng.ts';
import type { RouletteWager } from '../state.ts';
import { tablePayout } from './table.ts';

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
    case 'column':
      return n !== 0 && ((n - 1) % 3) + 1 === bet.column;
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
    case 'column':
      return bet.column === 1 || bet.column === 2 || bet.column === 3;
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
  if (a.kind === 'column' && b.kind === 'column') return a.column === b.column;
  if (a.kind === 'number' && b.kind === 'number') return a.number === b.number;
  return true;
}

/** Una copia de la apuesta (para guardarla sin compartir el objeto). */
export function copyRouletteBet(bet: RouletteBet): RouletteBet {
  return { ...bet };
}

// ---- Varias fichas por tirada -------------------------------------------------------------------

/** El valor `index` de la serie 1, 2, 5, 10, 20, 50… (0 = 1). */
function seriesValue(index: number): Decimal {
  const n = ROULETTE_CHIP_SERIES.length;
  const decade = Math.floor(index / n);
  return Decimal.pow(10, decade).mul(ROULETTE_CHIP_SERIES[index % n] ?? 1);
}

/** El lugar en la serie del valor redondo más grande que no pasa de `x` (0 si `x` < 1). */
function seriesIndexBelow(x: Decimal): number {
  if (x.lt(1)) return 0;
  const n = ROULETTE_CHIP_SERIES.length;
  const decade = Math.floor(x.log10().toNumber() + 1e-9);
  // Por si el logaritmo cae justo en el borde, se corrige mirando los valores de verdad.
  let index = decade * n + n - 1;
  while (index > 0 && seriesValue(index).gt(x)) index--;
  while (seriesValue(index + 1).lte(x)) index++;
  return index;
}

/**
 * Los valores de las fichas para lo que puedes apostar (`limit`: tu dinero, hasta el tope), de la
 * más chica a la más grande y sin repetir. Siempre hay al menos una ficha de 1.
 */
export function rouletteChips(limit: Decimal): Decimal[] {
  const { count, topShare, steps } = ROULETTE_CHIPS;
  const top = seriesIndexBelow(limit.div(topShare));
  const chips: Decimal[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const value = seriesValue(Math.max(0, top - i * steps));
    if (!chips.some((c) => c.eq(value))) chips.push(value);
  }
  return chips;
}

/** Junta las fichas por casilla (una pila por apuesta) y descarta las que no valen nada. */
export function mergeWagers(wagers: readonly RouletteWager[]): RouletteWager[] {
  const merged: RouletteWager[] = [];
  for (const w of wagers) {
    const stake = w.stake.floor();
    if (stake.lt(1)) continue;
    const same = merged.find((m) => sameRouletteBet(m.bet, w.bet));
    if (same) same.stake = same.stake.add(stake);
    else merged.push({ bet: copyRouletteBet(w.bet), stake });
  }
  return merged;
}

/** Lo que hay en la mesa en total. */
export function wagersTotal(wagers: readonly RouletteWager[]): Decimal {
  return wagers.reduce((sum, w) => sum.add(w.stake), new Decimal(0));
}

/** Lo que pagan todas las pilas juntas si sale `n` (cada una con la propina de Crupier Amigo). */
export function roulettePayout(wagers: readonly RouletteWager[], n: number, tip = 0): Decimal {
  return wagers.reduce(
    (sum, w) => sum.add(tablePayout(w.stake, roulettePayMult(w.bet, n), tip)),
    new Decimal(0),
  );
}

/** Probabilidad de que la mesa pague algo (aunque sea menos de lo puesto): números que cobran / 37. */
export function rouletteCoverage(wagers: readonly RouletteWager[]): number {
  let hits = 0;
  for (let n = 0; n <= ROULETTE_MAX; n++) {
    if (wagers.some((w) => rouletteWins(w.bet, n))) hits++;
  }
  return hits / ROULETTE_POCKETS;
}

/** El mejor número para lo que hay en la mesa: el que más paga (el más chico, si empatan). */
export function rouletteBest(
  wagers: readonly RouletteWager[],
  tip = 0,
): { number: number; payout: Decimal } {
  let best = { number: 0, payout: new Decimal(0) };
  for (let n = 0; n <= ROULETTE_MAX; n++) {
    const payout = roulettePayout(wagers, n, tip);
    if (payout.gt(best.payout)) best = { number: n, payout };
  }
  return best;
}
