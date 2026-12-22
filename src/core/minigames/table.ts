/**
 * Lo que comparten todas las mesas del casino (docs/GDD.md §8): cuánto se puede apostar, la espera
 * después de jugar y la propina de Crupier Amigo. Funciones puras; las usa core/game.ts.
 */
import Decimal from 'break_eternity.js';
import {
  BET_CAP_MIN,
  BET_CAP_MINUTES,
  TABLE_CHIPS,
  TABLE_CHIP_SERIES,
  WAIT_MIN_MS,
  WAIT_MS_PER_BET_MINUTE,
} from '../../data/minigames.ts';

/** La apuesta máxima: minutos de ingresos × Bolsillos Profundos, con un mínimo para empezar. */
export function betCap(incomePerMin: Decimal, capMult: number): Decimal {
  return Decimal.max(BET_CAP_MIN, incomePerMin.mul(BET_CAP_MINUTES * capMult)).floor();
}

export interface BetQuote {
  /** Lo que se apostaría (0 si no hay dinero). */
  bet: Decimal;
  /** La espera que dejaría en la mesa (ms, en segundos enteros). */
  waitMs: number;
}

/**
 * Cuánto es apostar una `fraction` de lo máximo posible (tu dinero, hasta el tope) y cuánto haría
 * esperar. La espera depende de la parte del tope que se apuesta: apostar el tope entero deja
 * WAIT_MS_PER_BET_MINUTE por cada uno de sus minutos, así que subir el tope también alarga la espera.
 */
export function quoteBet(
  money: Decimal,
  cap: Decimal,
  capMult: number,
  fraction: number,
): BetQuote {
  const limit = Decimal.min(money, cap);
  if (limit.lt(1)) return { bet: new Decimal(0), waitMs: WAIT_MIN_MS };
  const bet = Decimal.max(1, limit.mul(fraction).floor());
  return { bet, waitMs: betWait(bet, cap, capMult) };
}

/** La espera que deja apostar `bet` con ese tope (ms, en segundos enteros). */
export function betWait(bet: Decimal, cap: Decimal, capMult: number): number {
  const minutes = bet.div(cap).toNumber() * BET_CAP_MINUTES * capMult;
  const waitMs = Math.max(WAIT_MIN_MS, minutes * WAIT_MS_PER_BET_MINUTE);
  return Math.ceil(waitMs / 1000) * 1000;
}

/**
 * Lo que paga la mesa con la propina de Crupier Amigo (`tip` = 0,1 es 10% más). Es un extra sobre lo
 * que devuelve: no toca las probabilidades, así que el RTP queda multiplicado por (1 + tip).
 */
export function tablePayout(stake: Decimal, mult: number, tip: number): Decimal {
  if (mult <= 0) return new Decimal(0);
  return stake.mul(mult * (1 + tip)).floor();
}

// ---- Fichas (Ruleta y Blackjack) -----------------------------------------------------------------

/** El valor `index` de la serie 1, 2, 5, 10, 20, 50… (0 = 1). */
function seriesValue(index: number): Decimal {
  const n = TABLE_CHIP_SERIES.length;
  const decade = Math.floor(index / n);
  return Decimal.pow(10, decade).mul(TABLE_CHIP_SERIES[index % n] ?? 1);
}

/** El lugar en la serie del valor redondo más grande que no pasa de `x` (0 si `x` < 1). */
function seriesIndexBelow(x: Decimal): number {
  if (x.lt(1)) return 0;
  const n = TABLE_CHIP_SERIES.length;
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
export function tableChips(limit: Decimal): Decimal[] {
  const { count, topShare, steps } = TABLE_CHIPS;
  const top = seriesIndexBelow(limit.div(topShare));
  const chips: Decimal[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const value = seriesValue(Math.max(0, top - i * steps));
    if (!chips.some((c) => c.eq(value))) chips.push(value);
  }
  return chips;
}
