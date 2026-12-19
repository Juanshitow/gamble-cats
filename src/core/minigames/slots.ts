/**
 * Tragamonedas (docs/GDD.md §8): tres rodillos y una línea, la del medio. Mamá es comodín.
 * Reglas puras: dónde frena cada rodillo, qué paga la línea y sus probabilidades reales.
 *
 * Cada rodillo es una tira fija (SLOTS_REELS) y todas sus paradas valen igual: no hay "casi gano"
 * fabricados. Las probabilidades salen de contar todas las combinaciones, no de una tabla aparte.
 */
import {
  SLOTS_PRIZES,
  SLOTS_REELS,
  SLOTS_WILD,
  type CasinoSymbol,
  type SlotsPrize,
} from '../../data/minigames.ts';
import type { Rng } from '../rng.ts';

/** Sortea dónde frena cada rodillo (índice en su tira). */
export function rollSlots(rng: Rng): number[] {
  return SLOTS_REELS.map((strip) => rng.int(0, strip.length - 1));
}

/** El símbolo de una parada. `stop` puede pasarse del final: la tira da la vuelta. */
export function slotsSymbol(reel: number, stop: number): CasinoSymbol {
  const strip = SLOTS_REELS[reel] ?? [];
  const n = strip.length;
  return strip[((stop % n) + n) % n] ?? SLOTS_WILD;
}

/** Los tres símbolos de la línea que paga. */
export function slotsLine(stops: readonly number[]): CasinoSymbol[] {
  return stops.map((stop, reel) => slotsSymbol(reel, stop));
}

/** Qué rodillos forman el premio: los de su símbolo y los comodines. */
export function slotsMatches(line: readonly CasinoSymbol[], prize: SlotsPrize): boolean[] {
  return line.map((s) => s === prize.symbol || s === SLOTS_WILD);
}

/** De mayor a menor, para que gane siempre el mejor premio que cumpla la línea. */
const BEST_FIRST: readonly SlotsPrize[] = [...SLOTS_PRIZES].sort((a, b) => b.mult - a.mult);

/** El premio de una línea (el mejor, si cumple varios), o `null`. */
export function slotsPrize(line: readonly CasinoSymbol[]): SlotsPrize | null {
  return BEST_FIRST.find((p) => slotsMatches(line, p).filter(Boolean).length >= p.count) ?? null;
}

/**
 * Con los dos primeros rodillos ya quietos, el mejor premio de tres que todavía puede salir (o
 * `null`): es el suspenso del último rodillo.
 */
export function slotsHope(stopped: readonly CasinoSymbol[]): SlotsPrize | null {
  if (stopped.length !== SLOTS_REELS.length - 1) return null;
  return BEST_FIRST.find((p) => p.count === 3 && slotsMatches(stopped, p).every(Boolean)) ?? null;
}

/** Cuenta todas las combinaciones posibles y cuántas dan cada premio (`null` = nada). */
function countLines(): { total: number; hits: Map<SlotsPrize | null, number> } {
  const hits = new Map<SlotsPrize | null, number>();
  let lines: CasinoSymbol[][] = [[]];
  for (const strip of SLOTS_REELS) lines = lines.flatMap((l) => strip.map((s) => [...l, s]));
  for (const line of lines) {
    const prize = slotsPrize(line);
    hits.set(prize, (hits.get(prize) ?? 0) + 1);
  }
  return { total: lines.length, hits };
}

let counted: ReturnType<typeof countLines> | null = null;

/** Probabilidad exacta de un premio (`null` = no sacar nada). */
export function slotsChance(prize: SlotsPrize | null): number {
  counted ??= countLines();
  return (counted.hits.get(prize) ?? 0) / counted.total;
}

/** Lo que devuelve a la larga, exacto (0,97 = 97%). */
export function slotsRtp(tip = 0): number {
  return SLOTS_PRIZES.reduce((sum, p) => sum + slotsChance(p) * p.mult, 0) * (1 + tip);
}
