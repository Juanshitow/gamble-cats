/**
 * Dados, o "Doble o Nada" (docs/GDD.md §8): dos dados de la casa contra dos tuyos; gana la suma
 * mayor. Si ganas, cobras o arriesgas todo por el doble, hasta DICE_MAX_DOUBLES veces.
 *
 * - Primera tirada: empatar en DICE_HOUSE_TIE lo gana la casa y los demás empates se repiten. Esa
 *   es toda la ventaja de la mesa: 575 de 1186 (96,96% pagando el doble).
 * - Cada doble: se repiten todos los empates, así que es 50/50 exacto. Arriesgar no cambia lo que
 *   devuelve a la larga: solo hace los premios más grandes y más raros.
 *
 * Las probabilidades salen de contar las 1296 tiradas posibles, no de una tabla aparte.
 */
import { DICE_HOUSE_TIE, DICE_MAX_DOUBLES, DICE_WIN_MULT } from '../../data/minigames.ts';
import type { Rng } from '../rng.ts';

export const DIE_FACES = 6;
export type DicePair = [number, number];

/** Una tirada: los dados de la casa y los tuyos (1–6). */
export interface DiceThrow {
  house: DicePair;
  you: DicePair;
}

export type DiceOutcome = 'win' | 'lose' | 'tie';

export function diceSum(pair: DicePair): number {
  return pair[0] + pair[1];
}

/** Quién gana con esas sumas. `doubles`: cuántos dobles van arriesgados (0 = la primera tirada). */
export function sumsOutcome(house: number, you: number, doubles: number): DiceOutcome {
  if (you !== house) return you > house ? 'win' : 'lose';
  return doubles === 0 && you === DICE_HOUSE_TIE ? 'lose' : 'tie';
}

export function throwOutcome({ house, you }: DiceThrow, doubles: number): DiceOutcome {
  return sumsOutcome(diceSum(house), diceSum(you), doubles);
}

/** Tira hasta que alguien gane: todas las tiradas, con los empates que se repitieron. */
export function rollDice(rng: Rng, doubles: number): DiceThrow[] {
  const throws: DiceThrow[] = [];
  const pair = (): DicePair => [rng.int(1, DIE_FACES), rng.int(1, DIE_FACES)];
  for (;;) {
    const last: DiceThrow = { house: pair(), you: pair() };
    throws.push(last);
    if (throwOutcome(last, doubles) !== 'tie') return throws;
  }
}

/** ¿La ronda (que siempre termina en una tirada decidida) la ganaste tú? */
export function diceWon(throws: readonly DiceThrow[], doubles: number): boolean {
  const last = throws[throws.length - 1];
  return last !== undefined && throwOutcome(last, doubles) === 'win';
}

/** Cuánto paga cobrar después de ganar `doubles` dobles: la apuesta × esto. */
export function diceMult(doubles: number): number {
  return DICE_WIN_MULT * 2 ** doubles;
}

/** Cuenta las 6⁴ tiradas posibles y cuántas terminan en cada cosa. */
function countThrows(doubles: number): Record<DiceOutcome, number> {
  const count = { win: 0, lose: 0, tie: 0 };
  const n = DIE_FACES ** 4;
  for (let k = 0; k < n; k++) {
    const die = (i: number): number => 1 + (Math.floor(k / DIE_FACES ** i) % DIE_FACES);
    count[sumsOutcome(die(0) + die(1), die(2) + die(3), doubles)]++;
  }
  return count;
}

/** Probabilidad exacta de ganar una ronda (los empates se repiten, así que no cuentan). */
export function diceWinChance(doubles: number): number {
  const { win, lose } = countThrows(Math.min(1, doubles));
  return win / (win + lose);
}

/** Probabilidad de llegar a `doubles` dobles ganados, si arriesgas siempre. */
export function diceReachChance(doubles: number): number {
  return diceWinChance(0) * diceWinChance(1) ** doubles;
}

/** Lo que devuelve a la larga si arriesgas `doubles` veces (da lo mismo cuántas: ver arriba). */
export function diceRtp(doubles = 0, tip = 0): number {
  return diceReachChance(doubles) * diceMult(doubles) * (1 + tip);
}

/**
 * Con un dado tuyo todavía en el aire: cuánto tiene que salir como mínimo para ganar, o `null` si
 * la tirada ya está decidida (ganes lo que saques, o ni un 6 alcance para empatar).
 */
export function diceNeeds(house: number, firstDie: number, doubles: number): number | null {
  const results = Array.from({ length: DIE_FACES }, (_, i) =>
    sumsOutcome(house, firstDie + i + 1, doubles),
  );
  if (results.every((r) => r === results[0])) return null;
  const first = results.indexOf('win');
  return first < 0 ? null : first + 1;
}

/** ¿Se puede arriesgar otra vez? */
export function canDouble(doubles: number): boolean {
  return doubles < DICE_MAX_DOUBLES;
}
