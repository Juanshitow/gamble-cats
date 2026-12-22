/**
 * Blackjack (docs/GDD.md §8): tus cartas contra las de la casa, sin pasarse de 21. Pides, te plantas
 * o doblas (con las dos primeras); la casa pide hasta 17 y se planta ahí, también en el blando.
 *
 * - Mazo infinito: cada carta sale al azar de una baraja de 52, como un zapato que se baraja después
 *   de cada carta. Las cartas de una mano no cambian lo que viene, así que todo se calcula exacto.
 * - Con un As o un 10 a la vista, la casa mira su carta tapada: si tiene Blackjack, la mano termina
 *   al repartir (no llegas a doblar).
 * - Jugando perfecto devuelve 98,91% (BLACKJACK_PAYS). Las probabilidades y "la jugada que más
 *   devuelve" salen de calcular todas las manos posibles, no de una tabla aparte.
 */
import { BLACKJACK_PAYS, BLACKJACK_RULES } from '../../data/minigames.ts';
import type { Rng } from '../rng.ts';

/**
 * Una carta: 0–51. El palo es `card / 13` (SUITS) y `card % 13` la figura: 0 es el As, 1 el 2… 9
 * el 10, 10 la J, 11 la Q y 12 el K.
 */
export type Card = number;
export const DECK_SIZE = 52;
export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
export type Suit = (typeof SUITS)[number];
const RANKS = 13;
const { target: TARGET, dealerStands: DEALER_STANDS } = BLACKJACK_RULES;
/** Lo que suma el As de más cuando vale 11 en vez de 1. */
const SOFT_BONUS = 10;

export function cardSuit(card: Card): Suit {
  return SUITS[Math.floor(card / RANKS)] ?? 'spades';
}

/** La figura: 1 (As) a 13 (K). */
export function cardRank(card: Card): number {
  return (card % RANKS) + 1;
}

/** Lo que vale la carta: el As 1 (o 11, ver handTotal) y las figuras 10. */
export function cardValue(card: Card): number {
  return Math.min(cardRank(card), 10);
}

/** Una carta al azar (todas valen lo mismo, siempre: mazo infinito). */
export function drawCard(rng: Rng): Card {
  return rng.int(0, DECK_SIZE - 1);
}

export interface HandTotal {
  total: number;
  /** Un As vale 11 (pedir no te puede pasar). */
  soft: boolean;
}

/** El total de la mano: los Ases valen 11 si no te pasas (uno solo puede). */
export function handTotal(cards: readonly Card[]): HandTotal {
  let hard = 0;
  let ace = false;
  for (const card of cards) {
    const value = cardValue(card);
    hard += value;
    if (value === 1) ace = true;
  }
  return softTotal(hard, ace);
}

function softTotal(hard: number, ace: boolean): HandTotal {
  const soft = ace && hard + SOFT_BONUS <= TARGET;
  return { total: soft ? hard + SOFT_BONUS : hard, soft };
}

/** Blackjack: 21 con las dos primeras cartas. */
export function isNatural(cards: readonly Card[]): boolean {
  return cards.length === 2 && handTotal(cards).total === TARGET;
}

export function isBust(cards: readonly Card[]): boolean {
  return handTotal(cards).total > TARGET;
}

/** ¿La casa pide otra? Hasta 17, y en 17 se planta aunque sea blando. */
export function dealerHits(cards: readonly Card[]): boolean {
  return handTotal(cards).total < DEALER_STANDS;
}

/** Con un As o un 10 a la vista, la casa mira la tapada por si tiene Blackjack. */
export function dealerPeeks(up: Card): boolean {
  const value = cardValue(up);
  return value === 1 || value === 10;
}

/** Reparte como en la mesa: tú, la casa (a la vista), tú, la casa (tapada). */
export function dealBlackjack(rng: Rng): { player: Card[]; dealer: Card[] } {
  const p1 = drawCard(rng);
  const up = drawCard(rng);
  const p2 = drawCard(rng);
  const hole = drawCard(rng);
  return { player: [p1, p2], dealer: [up, hole] };
}

/** ¿La mano termina al repartir? Tu Blackjack, o el de la casa (que lo mira con As o 10). */
export function settledOnDeal(player: readonly Card[], dealer: readonly Card[]): boolean {
  return isNatural(player) || isNatural(dealer);
}

/**
 * La casa juega su mano y devuelve todas sus cartas. Solo pide si hace falta: si te pasaste o alguien
 * tuvo Blackjack, da vuelta la tapada y listo.
 */
export function dealerPlay(rng: Rng, player: readonly Card[], dealer: readonly Card[]): Card[] {
  const cards = [...dealer];
  if (isBust(player) || isNatural(player) || isNatural(cards)) return cards;
  while (dealerHits(cards)) cards.push(drawCard(rng));
  return cards;
}

/** Cómo terminó una mano, de tu lado. */
export type BlackjackOutcome =
  'natural' | 'win' | 'houseBust' | 'push' | 'lose' | 'bust' | 'houseNatural';

/** El resultado con las cartas ya jugadas (las de la casa, enteras). */
export function blackjackOutcome(
  player: readonly Card[],
  dealer: readonly Card[],
): BlackjackOutcome {
  const youNatural = isNatural(player);
  const houseNatural = isNatural(dealer);
  if (youNatural) return houseNatural ? 'push' : 'natural';
  if (houseNatural) return 'houseNatural';
  if (isBust(player)) return 'bust';
  if (isBust(dealer)) return 'houseBust';
  const you = handTotal(player).total;
  const house = handTotal(dealer).total;
  if (you === house) return 'push';
  return you > house ? 'win' : 'lose';
}

/** Lo que paga: lo puesto al principio × esto (doblando, ganar paga ×4 y empatar devuelve ×2). */
export function blackjackMult(outcome: BlackjackOutcome, doubled: boolean): number {
  const times = doubled ? 2 : 1;
  switch (outcome) {
    case 'natural':
      return BLACKJACK_PAYS.natural;
    case 'win':
    case 'houseBust':
      return BLACKJACK_PAYS.win * times;
    case 'push':
      return BLACKJACK_PAYS.push * times;
    default:
      return 0;
  }
}

/** ¿Ganaste algo de verdad (más de lo puesto)? El empate no se festeja. */
export function blackjackWon(outcome: BlackjackOutcome): boolean {
  return outcome === 'natural' || outcome === 'win' || outcome === 'houseBust';
}

// ---- Probabilidades exactas (mazo infinito) ------------------------------------------------------

/** Los valores de carta (1 = As) y su probabilidad: el 10 vale por 10, J, Q y K. */
const VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const chanceOf = (value: number): number => (value === 10 ? 4 : 1) / RANKS;

/** Probabilidad de que la casa tenga Blackjack con esa carta a la vista. */
function houseNaturalChance(upValue: number): number {
  if (upValue === 1) return chanceOf(10);
  if (upValue === 10) return chanceOf(1);
  return 0;
}

/** Los totales donde se planta la casa (17 a 21) y, al final, pasarse. */
const FINALS = TARGET - DEALER_STANDS + 2;
const finalsCache = new Map<number, Float64Array>();

/**
 * Cómo termina la casa con esa carta a la vista, sabiendo que no tiene Blackjack (si lo tuviera, ya
 * lo habría mirado y la mano habría terminado): probabilidad de 17, 18… 21 y de pasarse.
 */
function houseFinals(upValue: number): Float64Array {
  const cached = finalsCache.get(upValue);
  if (cached) return cached;
  const out = new Float64Array(FINALS);
  const go = (hard: number, ace: boolean, p: number, cards: number): void => {
    const { total } = softTotal(hard, ace);
    if (total > TARGET) {
      out[FINALS - 1] = (out[FINALS - 1] ?? 0) + p;
      return;
    }
    if (total >= DEALER_STANDS) {
      out[total - DEALER_STANDS] = (out[total - DEALER_STANDS] ?? 0) + p;
      return;
    }
    // La tapada no puede completar un Blackjack: esa mano ya se habría terminado.
    const skip = cards === 1 ? houseNaturalChance(upValue) : 0;
    for (const value of VALUES) {
      const completes = cards === 1 && hard + value === TARGET - SOFT_BONUS && (ace || value === 1);
      if (completes) continue;
      go(hard + value, ace || value === 1, (p * chanceOf(value)) / (1 - skip), cards + 1);
    }
  };
  go(upValue, upValue === 1, 1, 1);
  finalsCache.set(upValue, out);
  return out;
}

/** Probabilidad de que la casa se pase con esa carta a la vista (ya sabiendo que no tiene Blackjack). */
export function houseBustChance(up: Card): number {
  return houseFinals(cardValue(up))[FINALS - 1] ?? 0;
}

/** Ganar, empatar y perder, en ese orden. */
type Odds = readonly [win: number, push: number, lose: number];
const LOSE: Odds = [0, 0, 1];
const evOf = (o: Odds): number => o[0] - o[2];

function standOdds(total: number, upValue: number): Odds {
  const finals = houseFinals(upValue);
  let win = finals[FINALS - 1] ?? 0;
  let push = 0;
  let lose = 0;
  for (let i = 0; i < FINALS - 1; i++) {
    const p = finals[i] ?? 0;
    const house = DEALER_STANDS + i;
    if (total > house) win += p;
    else if (total === house) push += p;
    else lose += p;
  }
  return [win, push, lose];
}

const add = (a: Odds, b: Odds, p: number): Odds => [
  a[0] + b[0] * p,
  a[1] + b[1] * p,
  a[2] + b[2] * p,
];

/** Jugando perfecto desde acá (sin doblar): las chances y si conviene pedir. */
interface Play {
  odds: Odds;
  hit: boolean;
}
const playCache = new Map<number, Play>();

function playFrom(hard: number, ace: boolean, upValue: number): Play {
  const { total } = softTotal(hard, ace);
  if (total > TARGET) return { odds: LOSE, hit: false };
  const key = upValue * 1000 + (ace ? 100 : 0) + hard;
  const cached = playCache.get(key);
  if (cached) return cached;
  const stand = standOdds(total, upValue);
  // Con 21 te plantas solo: no hay nada mejor.
  const hit = total < TARGET ? hitOdds(hard, ace, upValue) : null;
  const play =
    hit && evOf(hit) > evOf(stand) ? { odds: hit, hit: true } : { odds: stand, hit: false };
  playCache.set(key, play);
  return play;
}

function hitOdds(hard: number, ace: boolean, upValue: number): Odds {
  let odds: Odds = [0, 0, 0];
  for (const value of VALUES) {
    odds = add(odds, playFrom(hard + value, ace || value === 1, upValue).odds, chanceOf(value));
  }
  return odds;
}

/** Doblar: una carta más y te plantas (lo ganado o perdido cuenta doble). */
function doubleOdds(hard: number, ace: boolean, upValue: number): Odds {
  let odds: Odds = [0, 0, 0];
  for (const value of VALUES) {
    const { total } = softTotal(hard + value, ace || value === 1);
    odds = add(odds, total > TARGET ? LOSE : standOdds(total, upValue), chanceOf(value));
  }
  return odds;
}

function handState(cards: readonly Card[]): { hard: number; ace: boolean } {
  let hard = 0;
  let ace = false;
  for (const card of cards) {
    const value = cardValue(card);
    hard += value;
    if (value === 1) ace = true;
  }
  return { hard, ace };
}

export type BlackjackMove = 'hit' | 'stand' | 'double';

/** Lo que se gana o pierde a la larga con cada jugada, en veces lo puesto al principio. */
export function blackjackMoveEvs(
  player: readonly Card[],
  up: Card,
  canDouble: boolean,
): Partial<Record<BlackjackMove, number>> {
  const { hard, ace } = handState(player);
  const upValue = cardValue(up);
  const { total } = softTotal(hard, ace);
  const evs: Partial<Record<BlackjackMove, number>> = { stand: evOf(standOdds(total, upValue)) };
  if (total < TARGET) {
    evs.hit = evOf(hitOdds(hard, ace, upValue));
    if (canDouble) evs.double = 2 * evOf(doubleOdds(hard, ace, upValue));
  }
  return evs;
}

/** La jugada que más devuelve a la larga (la "estrategia perfecta"). */
export function blackjackAdvice(
  player: readonly Card[],
  up: Card,
  canDouble: boolean,
): BlackjackMove {
  const evs = blackjackMoveEvs(player, up, canDouble);
  let best: BlackjackMove = 'stand';
  for (const move of ['hit', 'double'] as const) {
    const ev = evs[move];
    if (ev !== undefined && ev > (evs[best] ?? -Infinity)) best = move;
  }
  return best;
}

/** Probabilidad de pasarte si pides una carta más. */
export function bustChance(player: readonly Card[]): number {
  const { hard } = handState(player);
  return VALUES.reduce((sum, value) => (hard + value > TARGET ? sum + chanceOf(value) : sum), 0);
}

/** Cómo terminan las manos jugando perfecto, de 0 a 1 (suman 1), y lo que devuelve la mesa. */
export interface BlackjackOdds {
  /** Blackjack tuyo y no de la casa (paga 3 a 2). */
  natural: number;
  win: number;
  /** Ganar doblando (paga ×4 lo puesto al principio). */
  winDouble: number;
  /** Empate: te devuelve lo puesto (doblando, el doble). */
  push: number;
  pushDouble: number;
  lose: number;
  loseDouble: number;
  /** Lo que paga la mesa por cada 1 puesto al principio (sin restar lo que pones de más al doblar). */
  paid: number;
  /**
   * Lo que devuelve a la larga por cada 1 puesto al principio, sin la propina: lo que paga menos lo
   * que pusiste de más al doblar (98,91%).
   */
  rtp: number;
}

let oddsCache: BlackjackOdds | null = null;

/** Cuenta todas las manos posibles (carta a la vista y tus dos primeras), jugando perfecto. */
export function blackjackOdds(): BlackjackOdds {
  if (oddsCache) return oddsCache;
  const o = { natural: 0, win: 0, winDouble: 0, push: 0, pushDouble: 0, lose: 0, loseDouble: 0 };
  for (const up of VALUES) {
    const houseNatural = houseNaturalChance(up);
    for (const a of VALUES) {
      for (const b of VALUES) {
        const p = chanceOf(up) * chanceOf(a) * chanceOf(b);
        const hard = a + b;
        const ace = a === 1 || b === 1;
        if (softTotal(hard, ace).total === TARGET) {
          o.natural += p * (1 - houseNatural);
          o.push += p * houseNatural;
          continue;
        }
        o.lose += p * houseNatural;
        const q = p * (1 - houseNatural);
        const play = playFrom(hard, ace, up);
        const double = doubleOdds(hard, ace, up);
        if (2 * evOf(double) > evOf(play.odds)) {
          o.winDouble += q * double[0];
          o.pushDouble += q * double[1];
          o.loseDouble += q * double[2];
        } else {
          o.win += q * play.odds[0];
          o.push += q * play.odds[1];
          o.lose += q * play.odds[2];
        }
      }
    }
  }
  const { natural, win, push } = BLACKJACK_PAYS;
  const paid =
    o.natural * natural +
    o.win * win +
    o.winDouble * win * 2 +
    o.push * push +
    o.pushDouble * push * 2;
  oddsCache = { ...o, paid, rtp: paid - doubledChance(o) };
  return oddsCache;
}

/** Probabilidad de doblar (jugando perfecto). */
function doubledChance(o: Pick<BlackjackOdds, 'winDouble' | 'pushDouble' | 'loseDouble'>): number {
  return o.winDouble + o.pushDouble + o.loseDouble;
}

/**
 * Lo que devuelve a la larga jugando perfecto, con la propina de Crupier Amigo (que se suma a lo que
 * paga la mesa, no a lo que pones al doblar).
 */
export function blackjackRtp(tip = 0): number {
  const odds = blackjackOdds();
  return odds.paid * (1 + tip) - doubledChance(odds);
}

/** Una carta de verdad (para leer un guardado). */
export function isCard(v: unknown): v is Card {
  return Number.isInteger(v) && (v as number) >= 0 && (v as number) < DECK_SIZE;
}
