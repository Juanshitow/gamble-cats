import Decimal from 'break_eternity.js';
import { describe, expect, it } from 'vitest';
import { createGame, type GameCore } from '../../src/core/game';
import { createIncomeMeter } from '../../src/core/income';
import {
  rollScratchPrize,
  scratchCells,
  scratchLoseChance,
  scratchPrize,
  scratchRtp,
} from '../../src/core/minigames/scratch';
import {
  rollSlots,
  slotsChance,
  slotsHope,
  slotsLine,
  slotsPrize,
  slotsRtp,
} from '../../src/core/minigames/slots';
import { betCap, quoteBet, tablePayout } from '../../src/core/minigames/table';
import { createRng } from '../../src/core/rng';
import { createInitialState } from '../../src/core/state';
import {
  BASE_RTP,
  BET_CAP_MIN,
  BET_CAP_MINUTES,
  BET_FRACTIONS,
  CASINO_SYMBOLS,
  RTP_TOLERANCE,
  SCRATCH_CELLS,
  SCRATCH_PRIZES,
  SLOTS_PRIZES,
  SLOTS_REELS,
  type CasinoSymbol,
  type ScratchPrize,
  type SlotsPrize,
  TABLES,
  WAIT_MIN_MS,
  WAIT_MS_PER_BET_MINUTE,
} from '../../src/data/minigames';
import { getVip } from '../../src/data/vip';

const RATE = 1000;

/** Partida con la mesa de Rasca y Gana abierta, $1M y $1000 por minuto de ingresos. */
function newGame(vip: Record<string, number> = {}, eventSeed = 2): GameCore {
  const state = createInitialState('es');
  state.vip = { scratch_table: 1, ...vip };
  state.money = new Decimal(1e6);
  state.incomePerMin = new Decimal(RATE);
  return createGame(state, createRng(1), { eventRng: createRng(eventSeed) });
}

describe('mesas: apuesta, tope y espera', () => {
  it('cada mesa tiene su nodo en el Árbol Cósmico', () => {
    for (const table of TABLES) expect(getVip(table.vip)?.effect).toBe('table');
  });

  it('el tope son 10 min de ingresos × Bolsillos Profundos, con un mínimo', () => {
    expect(betCap(new Decimal(0), 3).toNumber()).toBe(BET_CAP_MIN);
    expect(betCap(new Decimal(RATE), 1).toNumber()).toBe(RATE * BET_CAP_MINUTES);
    expect(betCap(new Decimal(RATE), 1.5).toNumber()).toBe(RATE * BET_CAP_MINUTES * 1.5);
  });

  it('las fracciones son de lo máximo posible: tu dinero o el tope, lo que sea menor', () => {
    const cap = new Decimal(10_000);
    const rich = BET_FRACTIONS.map((f) => quoteBet(new Decimal(1e9), cap, 1, f).bet.toNumber());
    expect(rich).toEqual([1000, 2500, 5000, 10_000]);
    const poor = BET_FRACTIONS.map((f) => quoteBet(new Decimal(50), cap, 1, f).bet.toNumber());
    expect(poor).toEqual([5, 12, 25, 50]);
    expect(quoteBet(new Decimal(0.5), cap, 1, 1).bet.toNumber()).toBe(0);
  });

  it('la espera es proporcional a lo apostado, con un mínimo', () => {
    const cap = new Decimal(10_000);
    const wait = (bet: number, capMult = 1): number =>
      quoteBet(new Decimal(bet), cap, capMult, 1).waitMs;
    expect(wait(10_000)).toBe(BET_CAP_MINUTES * WAIT_MS_PER_BET_MINUTE);
    expect(wait(5000)).toBe((BET_CAP_MINUTES * WAIT_MS_PER_BET_MINUTE) / 2);
    expect(wait(1)).toBe(WAIT_MIN_MS);
    // Con el doble de tope, apostarlo entero hace esperar el doble: nunca es una granja.
    expect(wait(10_000, 2)).toBe(2 * wait(10_000));
  });

  it('la propina es un extra sobre lo que paga la mesa', () => {
    expect(tablePayout(new Decimal(100), 3, 0).toNumber()).toBe(300);
    expect(tablePayout(new Decimal(100), 3, 0.1).toNumber()).toBe(330);
    expect(tablePayout(new Decimal(100), 0, 0.1).toNumber()).toBe(0);
  });

  it('el medidor sembrado sigue con el ritmo guardado y lo va reemplazando por lo nuevo', () => {
    const meter = createIncomeMeter();
    meter.seed(0, new Decimal(RATE));
    expect(meter.estimate(0, 1).toNumber()).toBeCloseTo(RATE, 6);
    // A los 2,5 min sin ganar nada queda la mitad; a los 5, nada.
    expect(meter.estimate(2.4 * 60_000, 1).toNumber()).toBeCloseTo(RATE * 0.6, 6);
    expect(meter.estimate(5 * 60_000, 1).toNumber()).toBe(0);
  });
});

describe('Rasca y Gana: la tarjeta', () => {
  it('el RTP exacto de la tabla es 97%, y 107% con la propina al máximo', () => {
    expect(scratchRtp()).toBeCloseTo(BASE_RTP, 6);
    expect(scratchRtp(0.1)).toBeCloseTo(1.067, 6);
    expect(scratchLoseChance()).toBeGreaterThan(0);
    expect(SCRATCH_PRIZES.map((p) => p.symbol)).toEqual([...CASINO_SYMBOLS]);
  });

  // 10M y no 1M: el premio de ×50 hace que con 1M el azar solo ya mueva el RTP ±0,33% (una
  // desviación). Con 10M el margen de 0,5% son casi 5 desviaciones: pasa con cualquier semilla.
  it('10M de sorteos con semilla: RTP ±0,5% y cada premio con su probabilidad', () => {
    const rng = createRng(8);
    const n = 10_000_000;
    const hits = new Map<ScratchPrize | null, number>();
    for (let i = 0; i < n; i++) {
      const prize = rollScratchPrize(rng);
      hits.set(prize, (hits.get(prize) ?? 0) + 1);
    }
    let paid = 0;
    for (const p of SCRATCH_PRIZES) {
      const count = hits.get(p) ?? 0;
      paid += count * p.mult;
      expect(Math.abs(count / n - p.chance)).toBeLessThan(0.0007);
    }
    expect(Math.abs(paid / n - BASE_RTP)).toBeLessThan(RTP_TOLERANCE);
  }, 30_000);

  it('la tarjeta muestra el premio sorteado, y solo ese llega a 3 iguales', () => {
    const rng = createRng(9);
    for (const prize of [...SCRATCH_PRIZES, null]) {
      for (let i = 0; i < 500; i++) {
        const cells = scratchCells(prize?.symbol, rng);
        const counts = CASINO_SYMBOLS.map((s) => cells.filter((c) => c === s).length);
        counts.sort((a, b) => b - a);
        expect(cells).toHaveLength(SCRATCH_CELLS);
        expect(scratchPrize(cells)).toBe(prize);
        expect(counts[0]).toBe(prize ? 3 : 2);
        expect(counts[1]).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe('Rasca y Gana: jugar', () => {
  it('cobra la apuesta, guarda la tarjeta y paga recién al cobrarla', () => {
    const game = newGame();
    const { bet, waitMs } = game.quoteBet(0.5);
    expect(bet.toNumber()).toBe(5000);
    const card = game.playScratch(0.5)!;
    expect(card.stake.eq(bet)).toBe(true);
    expect(game.state.money.toNumber()).toBe(1e6 - 5000);
    expect(game.tableStatus('scratch')).toMatchObject({ waitMs, totalMs: waitMs });
    // Con una tarjeta sin cobrar no se compra otra.
    game.readyTables();
    game.tick(16);
    expect(game.playScratch(0.5)).toBeNull();
    const result = game.claimScratch()!;
    expect(result.payout.eq(card.payout)).toBe(true);
    expect(game.state.money.toNumber()).toBe(1e6 - 5000 + card.payout.toNumber());
    expect(game.claimScratch()).toBeNull();
  });

  it('mientras espera no se puede apostar; al terminar avisa', () => {
    const game = newGame();
    const ready: string[] = [];
    game.events.on('table:ready', (e) => ready.push(e.table));
    game.playScratch(0.1);
    game.claimScratch();
    expect(game.playScratch(0.1)).toBeNull();
    for (let t = 0; t < 40_000; t += 250) game.tick(250);
    expect(ready).toEqual(['scratch']);
    expect(game.playScratch(0.1)).not.toBeNull();
  });

  it('cerrada (sin comprar en el Árbol Cósmico) o sin dinero no se juega', () => {
    const closed = newGame();
    closed.state.vip = {};
    expect(closed.playScratch(1)).toBeNull();
    const broke = newGame();
    broke.state.money = new Decimal(0);
    expect(broke.playScratch(1)).toBeNull();
  });

  it('la jugada gratis la pone la casa: no cobra, no mira la espera y se gasta', () => {
    const game = newGame({ deep_pockets: 4 });
    expect(game.playScratch('free')).toBeNull();
    game.state.freePlays = { scratch: 1 };
    game.state.tables = { scratch: { cooldownMs: 9000, totalMs: 10_000 } };
    const card = game.playScratch('free')!;
    expect(card.free).toBe(true);
    // 10 min de ingresos, sin Bolsillos Profundos.
    expect(card.stake.toNumber()).toBe(RATE * 10);
    expect(game.state.money.toNumber()).toBe(1e6);
    expect(game.tableStatus('scratch')).toMatchObject({ freePlays: 0, waitMs: 9000 });
  });

  it('en lo ganado en total solo cuenta la ganancia, y no infla el tope de apuesta', () => {
    const game = newGame();
    const cap = game.betCap();
    const play = (cells: 'mom' | 'fish', payout: number): void => {
      game.state.scratch = {
        stake: new Decimal(100),
        free: false,
        cells: new Array(9).fill(cells),
        payout: new Decimal(payout),
      };
      game.claimScratch();
    };
    play('fish', 100);
    expect(game.state.stats.moneyEarned.toNumber()).toBe(0);
    play('mom', 5000);
    expect(game.state.stats.moneyEarned.toNumber()).toBe(4900);
    expect(game.betCap().eq(cap)).toBe(true);
  });

  it('Crupier Amigo: la propina ya viene en lo que paga la tarjeta', () => {
    const win = (tip: number): number => {
      const game = newGame(tip > 0 ? { friendly_dealer: tip } : {}, 11);
      for (let i = 0; i < 200; i++) {
        game.state.tables = {};
        const card = game.playScratch(1)!;
        game.claimScratch();
        const prize = scratchPrize(card.cells);
        if (prize) return card.payout.div(card.stake).toNumber() / prize.mult;
      }
      throw new Error('200 tarjetas sin premio');
    };
    expect(win(0)).toBe(1);
    expect(win(5)).toBeCloseTo(1.1, 4);
  });

  it('al renacer se pierde la tarjeta en curso y la espera, pero no las jugadas gratis', () => {
    const game = newGame();
    game.playScratch(1);
    game.state.freePlays = { scratch: 2 };
    for (const id of ['michi_pan', 'bolita', 'calcetines', 'siestas', 'bigotes', 'ovillo'])
      game.state.cats[id] = 2000;
    expect(game.rebirth()).not.toBeNull();
    expect(game.state.scratch).toBeNull();
    expect(game.tableStatus('scratch')).toMatchObject({ waitMs: 0, freePlays: 2, unlocked: true });
    expect(game.betCap().toNumber()).toBe(BET_CAP_MIN);
  });
});

describe('Tragamonedas: las reglas', () => {
  it('el RTP exacto, contando las 8.000 combinaciones, es 97% (y 107% con la propina al máximo)', () => {
    expect(SLOTS_REELS.map((strip) => strip.length)).toEqual([20, 20, 20]);
    for (const symbol of SLOTS_REELS.flat()) expect(CASINO_SYMBOLS).toContain(symbol);
    expect(slotsRtp()).toBeCloseTo(BASE_RTP, 6);
    expect(slotsRtp(0.1)).toBeCloseTo(1.067, 6);
    const all = [...SLOTS_PRIZES, null].reduce((sum, p) => sum + slotsChance(p), 0);
    expect(all).toBeCloseTo(1, 10);
  });

  it('Mamá es comodín, gana el mejor premio y dos pescados devuelven la apuesta', () => {
    const win = (line: string): string | undefined =>
      slotsPrize(line.split(' ') as CasinoSymbol[])?.id;
    expect(win('mom mom mom')).toBe('mom');
    expect(win('seven seven seven')).toBe('seven');
    expect(win('mom seven mom')).toBe('seven');
    expect(win('bell mom bell')).toBe('bell');
    expect(win('fish fish fish')).toBe('fish');
    expect(win('fish yarn fish')).toBe('fish2');
    expect(win('mom fish bell')).toBe('fish2');
    expect(win('mom mom yarn')).toBe('yarn');
    expect(win('mom yarn bell')).toBeUndefined();
    expect(win('seven seven bell')).toBeUndefined();
  });

  it('el suspenso es solo cuando los dos primeros rodillos todavía pueden dar tres', () => {
    expect(slotsHope(['bell', 'mom'])?.id).toBe('bell');
    expect(slotsHope(['mom', 'mom'])?.id).toBe('mom');
    expect(slotsHope(['fish', 'fish'])?.id).toBe('fish');
    expect(slotsHope(['bell', 'seven'])).toBeNull();
    expect(slotsHope(['bell'])).toBeNull();
  });

  // El premio de ×100 mueve el RTP ±0,12% (una desviación) con 10M: el margen son unas 4.
  it('10M de tiradas con semilla: RTP ±0,5% y cada premio con su probabilidad', () => {
    const rng = createRng(8);
    const n = 10_000_000;
    // Contar por parada y ver el premio al final: 8.000 combinaciones en vez de 10M de búsquedas.
    const counts = new Uint32Array(20 * 20 * 20);
    for (let i = 0; i < n; i++) {
      const [a = 0, b = 0, c = 0] = rollSlots(rng);
      const k = (a * 20 + b) * 20 + c;
      counts[k] = (counts[k] ?? 0) + 1;
    }
    const hits = new Map<SlotsPrize | null, number>();
    counts.forEach((count, k) => {
      const prize = slotsPrize(slotsLine([Math.floor(k / 400), Math.floor(k / 20) % 20, k % 20]));
      hits.set(prize, (hits.get(prize) ?? 0) + count);
    });
    let paid = 0;
    for (const p of SLOTS_PRIZES) {
      const count = hits.get(p) ?? 0;
      paid += count * p.mult;
      expect(Math.abs(count / n - slotsChance(p))).toBeLessThan(0.0007);
    }
    expect(Math.abs(paid / n - BASE_RTP)).toBeLessThan(RTP_TOLERANCE);
  }, 30_000);
});

describe('Tragamonedas: jugar', () => {
  const stopOf = (reel: number, symbol: CasinoSymbol): number => SLOTS_REELS[reel]!.indexOf(symbol);

  it('cobra, guarda la tirada y paga recién al cobrarla; su espera es solo suya', () => {
    const game = newGame({ slots_table: 1 });
    const { bet, waitMs } = game.quoteBet(0.5);
    const spin = game.playSlots(0.5)!;
    expect(spin.stake.eq(bet)).toBe(true);
    expect(game.state.money.toNumber()).toBe(1e6 - 5000);
    const mult = slotsPrize(slotsLine(spin.stops))?.mult ?? 0;
    expect(spin.payout.toNumber()).toBe(5000 * mult);
    expect(game.tableStatus('slots')).toMatchObject({ waitMs, totalMs: waitMs });
    expect(game.tableStatus('scratch').waitMs).toBe(0);
    game.readyTables();
    game.tick(16);
    expect(game.playSlots(0.5)).toBeNull();
    expect(game.claimSlots()).toMatchObject({ table: 'slots', free: false });
    expect(game.claimSlots()).toBeNull();
    expect(game.playSlots(0.5)).not.toBeNull();
  });

  it('cerrada no se juega; la jugada gratis la pone la casa', () => {
    expect(newGame().playSlots(1)).toBeNull();
    const game = newGame({ slots_table: 1 });
    expect(game.playSlots('free')).toBeNull();
    game.state.freePlays = { slots: 1 };
    expect(game.playSlots('free')?.stake.toNumber()).toBe(RATE * 10);
    expect(game.state.money.toNumber()).toBe(1e6);
  });

  it('tres 7 o tres Mamás cuentan como jackpot y dan el logro; una campana no', () => {
    const game = newGame({ slots_table: 1 });
    const spin = (symbol: CasinoSymbol): void => {
      const stops = [0, 1, 2].map((reel) => stopOf(reel, symbol));
      game.state.slots = { stake: new Decimal(1), free: false, stops, payout: new Decimal(1) };
      game.claimSlots();
    };
    spin('bell');
    expect(game.state.stats.jackpots).toBe(0);
    expect(game.state.achievements).not.toContain('slots_jackpot');
    spin('seven');
    expect(game.state.stats.jackpots).toBe(1);
    expect(game.state.achievements).toContain('slots_jackpot');
    spin('mom');
    expect(game.state.stats.jackpots).toBe(2);
  });
});
